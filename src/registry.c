// macOS transport and filesystem primitives. Resolution and lock policy live in Blood.
#include <CommonCrypto/CommonDigest.h>
#include <curl/curl.h>
#include <sys/stat.h>
#include <sys/file.h>
#include <removefile.h>
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

// macOS ships the libarchive ABI without headers in the command-line SDK.
struct archive;
struct archive_entry;
extern struct archive *archive_read_new(void);
extern int archive_read_support_filter_gzip(struct archive *);
extern int archive_read_support_format_tar(struct archive *);
extern int archive_read_open_memory(struct archive *, const void *, size_t);
extern int archive_read_next_header(struct archive *, struct archive_entry **);
extern ssize_t archive_read_data(struct archive *, void *, size_t);
extern int archive_read_free(struct archive *);
extern const char *archive_entry_pathname(struct archive_entry *);
extern const char *archive_entry_symlink(struct archive_entry *);
extern const char *archive_entry_hardlink(struct archive_entry *);
extern mode_t archive_entry_mode(struct archive_entry *);

#define STAGE ".bbun-stage/"
#define LIMIT (64 * 1024 * 1024)
static CURL *client;
static int lockfd = -1;
static size_t size;
static unsigned char *data;

static size_t receive(char *bytes, size_t width, size_t n, void *unused) {
    if (width && n > (LIMIT-size)/width) return 0;
    memcpy(data+size,bytes,width*n);
    size += width*n;
    return width*n;
}

static int fetch(const char *url, int metadata) {
    if (!client) client=curl_easy_init();
    if (!data) data=malloc(LIMIT+1);
    if (!client || !data) return 0;
    size=0;
    struct curl_slist *headers=NULL;
    if (metadata) headers=curl_slist_append(NULL,"Accept: application/vnd.npm.install-v1+json");
    curl_easy_setopt(client,CURLOPT_HTTPHEADER,headers);
    curl_easy_setopt(client,CURLOPT_URL,url);
    curl_easy_setopt(client,CURLOPT_PROTOCOLS_STR,"https,http");
    curl_easy_setopt(client,CURLOPT_ACCEPT_ENCODING,"");
    curl_easy_setopt(client,CURLOPT_CONNECTTIMEOUT,10L);
    curl_easy_setopt(client,CURLOPT_TIMEOUT,60L);
    curl_easy_setopt(client,CURLOPT_WRITEFUNCTION,receive);
    CURLcode result=curl_easy_perform(client);
    long status=0;
    curl_easy_getinfo(client,CURLINFO_RESPONSE_CODE,&status);
    curl_slist_free_all(headers);
    if(result || status!=200) {
        fprintf(stderr,"registry: HTTP %ld (%s)\n",status,curl_easy_strerror(result));
        return 0;
    }
    return 1;
}

// The Blood caller takes an owned UTF-8 copy before requesting another URL.
const char *bb_metadata(const char *url) {
    if(!fetch(url,1) || memchr(data,0,size))return "";
    data[size]=0;
    return (const char *)data;
}

static int dirs(char *path) {
    for(char *p=path+1;*p;p++) {
        if(*p!='/')continue;
        *p=0;
        int rc=mkdir(path,0755);
        *p='/';
        if(rc && errno!=EEXIST)return 0;
    }
    return 1;
}

static int unpack(const char *dest) {
    struct archive *a=archive_read_new();
    if(!a)return 0;
    archive_read_support_filter_gzip(a);
    archive_read_support_format_tar(a);
    int rc=archive_read_open_memory(a,data,size);
    struct archive_entry *e;
    size_t total=0,count=0;
    char root[NAME_MAX+1]={0};
    while(!rc && !(rc=archive_read_next_header(a,&e))) {
        const char *path=archive_entry_pathname(e);
        mode_t mode=archive_entry_mode(e);
        if(++count>50000 || !path || archive_entry_symlink(e) || archive_entry_hardlink(e))goto bad;
        if(S_ISDIR(mode))continue;
        const char *slash=strchr(path,'/');
        if(!S_ISREG(mode) || !slash || !slash[1] || slash-path>NAME_MAX || strchr(path,'\\'))goto bad;
        if(!root[0])memcpy(root,path,slash-path);
        if(strlen(root)!=(size_t)(slash-path) || strncmp(root,path,slash-path))goto bad;
        for(const char *p=path;*p;) {
            size_t n=strcspn(p,"/");
            if(!n || (n==1 && *p=='.') || (n==2 && !strncmp(p,"..",2)) ||
               (n==12 && !strncasecmp(p,"node_modules",12)))goto bad;
            p+=n;
            if(*p)p++;
        }
        char file[PATH_MAX];
        if(snprintf(file,sizeof file,STAGE "node_modules/%s/%s",dest,slash+1)>=sizeof file || !dirs(file))goto bad;
        int fd=open(file,O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW,mode&0111?0755:0644);
        if(fd<0)goto bad;
        char buf[32768];
        ssize_t n;
        while((n=archive_read_data(a,buf,sizeof buf))>0) {
            total+=n;
            if(total>256*1024*1024 || write(fd,buf,n)!=n){ close(fd);goto bad; }
        }
        if(close(fd) || n<0)goto bad;
    }
    archive_read_free(a);
    return rc==1 && count>0;
bad:
    archive_read_free(a);
    return 0;
}

static int verified(const uint8_t *digest) {
    unsigned char actual[64];
    CC_SHA512(data,(CC_LONG)size,actual);
    return !memcmp(actual,digest,sizeof actual);
}

uint8_t bb_unpack(const char *url,const char *dest,const uint8_t *digest,size_t len,const uint8_t *body,size_t bytes) {
    if(len!=64)return 0;
    if(!data)data=malloc(LIMIT+1);
    if(!data)return 0;
    const char *home=getenv("HOME");
    char cache[PATH_MAX]={0}, hex[129];
    static const char digits[]="0123456789abcdef";
    for(int i=0;i<64;i++){
        hex[2*i]=digits[digest[i]>>4];
        hex[2*i+1]=digits[digest[i]&15];
    }
    hex[128]=0;
    if(home && *home=='/' && snprintf(cache,sizeof cache,"%s/Library/Caches/bbun/%s",home,hex)<sizeof cache){
        FILE *f=bytes ? NULL : fopen(cache,"rb");
        if(f){
            size=fread(data,1,LIMIT,f);
            int ok=fgetc(f)==EOF && !ferror(f) && verified(digest);
            fclose(f);
            if(ok)return unpack(dest);
        }
    }else cache[0]=0;
    // Ask Blood for HTTP bytes only after a cache miss.
    if(bytes){
        if(bytes>LIMIT)return 0;
        memcpy(data,body,bytes);
        size=bytes;
    }else if(!strncmp(url,"http://",7))return 2;
    else if(!fetch(url,0))return 0;
    if(!verified(digest))return 0;
    if(*cache && dirs(cache)){
        char temp[PATH_MAX];
        if(snprintf(temp,sizeof temp,"%s.XXXXXXXX",cache)<sizeof temp){
            int fd=mkstemp(temp);
            if(fd>=0){
                int ok=write(fd,data,size)==size;
                if(!close(fd) && ok)rename(temp,cache);
                unlink(temp);
            }
        }
    }
    return unpack(dest);
}

uint8_t bb_begin(void) {
    lockfd=open(".",O_RDONLY);
    if(lockfd<0 || flock(lockfd,LOCK_EX|LOCK_NB) || mkdir(".bbun-stage",0700))return 0;
    return 1;
}

void bb_cleanup(void) {
    if(rmdir(".bbun-stage"))removefile(".bbun-stage",NULL,REMOVEFILE_RECURSIVE);
    close(lockfd);
}

// Publish only after every tarball has been checked and staged.
uint8_t bb_commit(uint8_t manifest,uint8_t lock_changed) {
    const char *paths[3]={"node_modules"};
    int exists[3]={0}, n=1, i=0;
    if(lock_changed)paths[n++]="bbun.lock";
    if(manifest)paths[n++]="package.json";
    struct stat st;
    for(;i<n;i++){
        char src[128];
        snprintf(src,sizeof src,STAGE "%s",paths[i]);
        exists[i]=!lstat(paths[i],&st);
        if(exists[i] && !(i?S_ISREG(st.st_mode):S_ISDIR(st.st_mode)))break;
        if(renamex_np(src,paths[i],exists[i]?RENAME_SWAP:RENAME_EXCL))break;
    }
    if(i==n && exists[0] && lstat(STAGE "node_modules/.bbun-managed",&st)){
        char backup[]=".bbun-backup-XXXXXXXX";
        if(!mkdtemp(backup))goto rollback;
        char name[128];
        snprintf(name,sizeof name,"%s/node_modules",backup);
        if(rename(STAGE "node_modules",name))goto rollback;
        fprintf(stderr,"Previous node_modules saved in %s\n",name);
    }
    if(i==n)return 1;
rollback:
    while(i-->0){
        char src[128];
        snprintf(src,sizeof src,STAGE "%s",paths[i]);
        int rc=exists[i]?renamex_np(src,paths[i],RENAME_SWAP):rename(paths[i],src);
        if(rc){fprintf(stderr,"Recovery files retained in .bbun-stage\n");exit(1);}
    }
    return 0;
}
