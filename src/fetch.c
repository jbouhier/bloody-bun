// Nonblocking HTTP transport. One multi handle per CLI, callbacks on the JS thread.
#include <JavaScriptCore/JavaScript.h>
#include <curl/curl.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>

typedef struct { char *p; size_t len,cap; } Buffer;
typedef struct Request {
    CURL *easy;
    struct curl_slist *headers;
    JSObjectRef finish;
    Buffer head,body;
    struct Request *next;
} Request;
static CURLM *multi;
static Request *pending;

static size_t append(Buffer *b,const char *src,size_t len,size_t max) {
    if(len>max-b->len || memchr(src,0,len))return 0;
    size_t need=b->len+len+1;
    if(need>b->cap){
        size_t cap=need>max/2 ? max+1 : need*2;
        char *p=realloc(b->p,cap);
        if(!p)return 0;
        b->cap=cap;
        b->p=p;
    }
    memcpy(b->p+b->len,src,len);
    b->len+=len;
    b->p[b->len]=0;
    return len;
}

static size_t receive_body(char *p,size_t width,size_t n,void *buf) {
    return append(buf,p,width*n,16*1024*1024);
}
static size_t receive_head(char *p,size_t width,size_t n,void *buf) {
    Buffer *b=buf;
    if(width*n>=5 && !memcmp(p,"HTTP/",5))b->len=0;
    return append(b,p,width*n,65536);
}

static char *copy(JSContextRef ctx,JSValueRef value) {
    if(!JSValueIsString(ctx,value))return NULL;
    JSStringRef s=JSValueToStringCopy(ctx,value,NULL);
    size_t cap=JSStringGetMaximumUTF8CStringSize(s);
    char *text=malloc(cap);
    size_t used=text?JSStringGetUTF8CString(s,text,cap):0;
    if(text && (!used || used!=strlen(text)+1)){free(text);text=NULL;}
    JSStringRelease(s);
    return text;
}

static void dispose(JSContextRef ctx,Request *r) {
    if(r->finish)JSValueUnprotect(ctx,r->finish);
    if(r->easy)curl_easy_cleanup(r->easy);
    curl_slist_free_all(r->headers);
    free(r->head.p);
    free(r->body.p);
    free(r);
}

JSValueRef bb_fetch(JSContextRef ctx,JSObjectRef fn,JSObjectRef self,size_t n,const JSValueRef a[],JSValueRef *error) {
    if(n!=5 || !JSValueIsObject(ctx,a[4]))return JSValueMakeBoolean(ctx,0);
    JSObjectRef callback=JSValueToObject(ctx,a[4],error);
    if(!callback || !JSObjectIsFunction(ctx,callback))return JSValueMakeBoolean(ctx,0);
    if(!multi)multi=curl_multi_init();
    Request *r=calloc(1,sizeof *r);
    char *url=copy(ctx,a[0]), *method=copy(ctx,a[1]), *body=copy(ctx,a[2]), *headers=copy(ctx,a[3]);
    int ok=0;
    if(!multi || !r || !url || !method || !headers || (!body && !JSValueIsNull(ctx,a[2])))goto done;
    if(strspn(method,"ABCDEFGHIJKLMNOPQRSTUVWXYZ")!=strlen(method) || strchr(headers,'\r'))goto done;
    r->easy=curl_easy_init();
    if(!r->easy)goto done;
    char *cursor=headers,*line;
    while((line=strsep(&cursor,"\n"))){
        if(!*line)continue;
        struct curl_slist *list=curl_slist_append(r->headers,line);
        if(!list)goto done;
        r->headers=list;
    }
#define SET(opt,val) if(curl_easy_setopt(r->easy,CURLOPT_##opt,val)!=CURLE_OK)goto done
    SET(URL,url);
    SET(PROTOCOLS_STR,"http,https");
    SET(DISALLOW_USERNAME_IN_URL,1L);
    SET(NOSIGNAL,1L);
    SET(TIMEOUT,60L);
    SET(CONNECTTIMEOUT,10L);
    SET(ACCEPT_ENCODING,"");
    SET(HTTPHEADER,r->headers);
    SET(CUSTOMREQUEST,method);
    if(!strcmp(method,"HEAD")){SET(NOBODY,1L);}
    if(body){SET(COPYPOSTFIELDS,body);}
    SET(WRITEFUNCTION,receive_body);
    SET(WRITEDATA,&r->body);
    SET(HEADERFUNCTION,receive_head);
    SET(HEADERDATA,&r->head);
    SET(PRIVATE,r);
#undef SET
    if(curl_multi_add_handle(multi,r->easy)!=CURLM_OK)goto done;
    r->finish=callback;
    JSValueProtect(ctx,callback);
    r->next=pending;
    pending=r;
    ok=1;
done:
    if(!ok && r)dispose(ctx,r);
    free(url);free(method);free(headers);free(body);
    return JSValueMakeBoolean(ctx,ok);
}

static JSValueRef string(JSContextRef ctx,const char *s) {
    JSStringRef str=JSStringCreateWithUTF8CString(s?s:"");
    JSValueRef v=JSValueMakeString(ctx,str);
    JSStringRelease(str);
    return v;
}

// Return 1 after a callback so newly scheduled timers are checked before polling.
extern int bb_poll_server(JSContextRef,CURLM *,int,JSValueRef *);
int bb_poll_fetch(JSContextRef ctx,int timeout,JSValueRef *error) {
    if(!pending){
        int rc=bb_poll_server(ctx,NULL,timeout,error);
        if(rc<0)goto failed;
        return rc;
    }
    int running,left,completed=0;
    if(curl_multi_perform(multi,&running)!=CURLM_OK)goto failed;
    CURLMsg *msg;
    while((msg=curl_multi_info_read(multi,&left))){
        if(msg->msg!=CURLMSG_DONE)continue;
        CURLcode result=msg->data.result;
        Request *r=NULL;
        long status=0;
        curl_easy_getinfo(msg->easy_handle,CURLINFO_PRIVATE,&r);
        curl_easy_getinfo(msg->easy_handle,CURLINFO_RESPONSE_CODE,&status);
        curl_multi_remove_handle(multi,msg->easy_handle);
        Request **link=&pending;
        while(*link!=r)link=&(*link)->next;
        *link=r->next;
        JSValueRef args[]={JSValueMakeNumber(ctx,status),string(ctx,r->head.p),string(ctx,r->body.p),
            string(ctx,result?curl_easy_strerror(result):"")};
        JSObjectCallAsFunction(ctx,r->finish,NULL,4,args,error);
        dispose(ctx,r);
        completed++;
        if(*error)return 1;
    }
    if(!completed && pending && bb_poll_server(ctx,multi,timeout,error)<0)goto failed;
    return 1;
failed:
    *error=string(ctx,"HTTP event loop failed");
    return 1;
}

void bb_close_fetch(JSContextRef ctx) {
    while(pending){
        Request *r=pending;
        pending=r->next;
        curl_multi_remove_handle(multi,r->easy);
        dispose(ctx,r);
    }
    if(multi)curl_multi_cleanup(multi);
    multi=NULL;
}
