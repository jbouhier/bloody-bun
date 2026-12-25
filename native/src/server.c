// Loopback-only, single-listener adapter. Blood parses requests and formats
// replies. Nonblocking sockets share the fetch poller and timer deadlines.
#include <JavaScriptCore/JavaScript.h>
#include <curl/curl.h>
#include <arpa/inet.h>
#include <errno.h>
#include <fcntl.h>
#include <poll.h>
#include <stdlib.h>
#include <stdint.h>
#include <string.h>
#include <time.h>
#include <unistd.h>

extern uintptr_t bb_http_request(const unsigned char *,size_t);
extern uintptr_t bb_http_response(const char *,size_t,uint8_t);
enum { LIMIT=64, REQUEST_LIMIT=1024*1024+65536, RESPONSE_LIMIT=16*1024*1024 };
typedef struct {
    int fd,waiting,head;
    uint64_t id,deadline;
    char *data;
    size_t len,offset,cap;
} Peer;
static Peer peers[LIMIT];
static int listener=-1;
static uint64_t serial;
static JSObjectRef handler;
static uint64_t now_ms(void){return clock_gettime_nsec_np(CLOCK_MONOTONIC)/1000000;}

static void drop(Peer *p) {
    if(p->id)close(p->fd);
    free(p->data);
    *p=(Peer){0};
}
static void stop(JSContextRef ctx) {
    if(listener>=0)close(listener);
    listener=-1;
    if(handler)JSValueUnprotect(ctx,handler);
    handler=NULL;
}
void bb_close_server(JSContextRef ctx) {
    stop(ctx);
    for(int i=0;i<LIMIT;i++)drop(peers+i);
}

#define CALLBACK(name) JSValueRef name(JSContextRef ctx,JSObjectRef fn,JSObjectRef self,size_t n,const JSValueRef a[],JSValueRef *error)
CALLBACK(bb_listen) {
    if(n!=2 || !JSValueIsNumber(ctx,a[0]) || !JSValueIsObject(ctx,a[1]) || listener>=0)goto fail;
    double port=JSValueToNumber(ctx,a[0],error);
    JSObjectRef callback=JSValueToObject(ctx,a[1],error);
    if(!(port>=0 && port<=65535) || !JSObjectIsFunction(ctx,callback))goto fail;
    struct sockaddr_in addr={.sin_family=AF_INET,.sin_port=htons((uint16_t)port),.sin_addr.s_addr=htonl(INADDR_LOOPBACK)};
    socklen_t len=sizeof addr;
    int fd=socket(AF_INET,SOCK_STREAM,0),one=1;
    if(fd<0)goto fail;
    setsockopt(fd,SOL_SOCKET,SO_REUSEADDR,&one,sizeof one);
    if(fcntl(fd,F_SETFL,O_NONBLOCK)<0 || bind(fd,(struct sockaddr *)&addr,len) ||
       listen(fd,LIMIT) || getsockname(fd,(struct sockaddr *)&addr,&len)){
        close(fd);
        goto fail;
    }
    listener=fd;
    handler=callback;
    JSValueProtect(ctx,handler);
    return JSValueMakeNumber(ctx,ntohs(addr.sin_port));
fail:
    return JSValueMakeNumber(ctx,0);
}
CALLBACK(bb_stop) {
    if(n && JSValueToBoolean(ctx,a[0]))bb_close_server(ctx);
    else stop(ctx);
    return JSValueMakeUndefined(ctx);
}

static void refuse(Peer *p,int status) {
    char buf[128];
    int n=snprintf(buf,sizeof buf,"HTTP/1.1 %d Error\r\nConnection: close\r\nContent-Length: 0\r\n\r\n",status);
    free(p->data);
    p->data=strdup(buf);
    if(!p->data){drop(p);return;}
    p->len=n;
    p->waiting=0;
    p->offset=0;
    p->cap=0;
}
static char *utf8(JSStringRef s,size_t *len) {
    size_t cap=JSStringGetMaximumUTF8CStringSize(s);
    if(cap>3ULL*RESPONSE_LIMIT+1)return NULL;
    char *text=malloc(cap);
    if(!text)return NULL;
    size_t used=JSStringGetUTF8CString(s,text,cap);
    if(!used || used-1>RESPONSE_LIMIT){free(text);return NULL;}
    *len=used-1;
    return text;
}
CALLBACK(bb_reply) {
    if(n!=2 || !JSValueIsNumber(ctx,a[0]) || !JSValueIsString(ctx,a[1]))return JSValueMakeUndefined(ctx);
    double id=JSValueToNumber(ctx,a[0],error);
    for(int i=0;i<LIMIT;i++){
        Peer *p=peers+i;
        if(!p->waiting || p->id!=id)continue;
        JSStringRef s=JSValueToStringCopy(ctx,a[1],error);
        size_t len;
        char *json=utf8(s,&len);
        JSStringRelease(s);
        JSStringRef wire=json?(JSStringRef)bb_http_response(json,len,p->head):NULL;
        free(json);
        if(!wire){refuse(p,500);break;}
        p->data=utf8(wire,&p->len);
        JSStringRelease(wire);
        p->waiting=0;
        if(!p->data)refuse(p,500);
        break;
    }
    return JSValueMakeUndefined(ctx);
}

static void accept_one(void) {
    int fd=accept(listener,NULL,NULL),one=1;
    if(fd<0)return;
    if(fcntl(fd,F_SETFL,O_NONBLOCK)==0 && !setsockopt(fd,SOL_SOCKET,SO_NOSIGPIPE,&one,sizeof one)){
        for(int i=0;i<LIMIT;i++)if(!peers[i].id){
            peers[i]=(Peer){.id=++serial,.fd=fd,.deadline=now_ms()+30000,.cap=8192};
            peers[i].data=malloc(8192);
            if(!peers[i].data)drop(peers+i);
            return;
        }
    }
    close(fd);
}

static void dispatch(JSContextRef ctx,Peer *p,JSValueRef *error) {
    if(!p->cap){
        ssize_t sent=send(p->fd,p->data+p->offset,p->len-p->offset,0);
        if(sent>0)p->offset+=sent;
        if(p->offset==p->len || (sent<0 && errno!=EAGAIN && errno!=EINTR))drop(p);
        return;
    }
    if(!handler){drop(p);return;}
    if(p->cap==p->len){
        if(p->cap==REQUEST_LIMIT){refuse(p,413);return;}
        p->cap=p->cap*2>REQUEST_LIMIT?REQUEST_LIMIT:p->cap*2;
        char *next=realloc(p->data,p->cap);
        if(!next){drop(p);return;}
        p->data=next;
    }
    ssize_t got=recv(p->fd,p->data+p->len,p->cap-p->len,0);
    if(got<0 && (errno==EAGAIN || errno==EINTR))return;
    if(got<=0){drop(p);return;}
    p->len+=got;
    JSStringRef parsed=(JSStringRef)bb_http_request((unsigned char *)p->data,p->len);
    if(!parsed)return;
    JSValueRef req=JSValueMakeFromJSONString(ctx,parsed);
    JSStringRelease(parsed);
    if(!req || JSValueIsNumber(ctx,req)){
        refuse(p,req?(int)JSValueToNumber(ctx,req,NULL):400);
        return;
    }
    p->head=p->len>=5 && !memcmp(p->data,"HEAD ",5);
    free(p->data);
    p->data=NULL;
    p->cap=p->len=0;
    p->waiting=1;
    JSValueRef args[]={JSValueMakeNumber(ctx,p->id),req};
    JSObjectCallAsFunction(ctx,handler,NULL,2,args,error);
}

int bb_poll_server(JSContextRef ctx,CURLM *multi,int timeout,JSValueRef *error) {
    struct curl_waitfd fds[LIMIT+1];
    Peer *map[LIMIT+1];
    int n=0,active=listener>=0;
    if(active){
        map[n]=NULL;
        fds[n++]=(struct curl_waitfd){listener,CURL_WAIT_POLLIN,0};
    }
    uint64_t now=now_ms();
    for(int i=0;i<LIMIT;i++){
        Peer *p=peers+i;
        if(!p->id)continue;
        if(now>=p->deadline || (listener<0 && p->cap)){drop(p);continue;}
        active=1;
        int left=(int)(p->deadline-now);
        if(timeout<0 || left<timeout)timeout=left;
        if(p->waiting)continue;
        map[n]=p;
        fds[n++]=(struct curl_waitfd){p->fd,p->cap?CURL_WAIT_POLLIN:CURL_WAIT_POLLOUT,0};
    }
    if(!active && !multi)return 0;
    if(multi){
        if(curl_multi_poll(multi,fds,n,timeout<0?1000:timeout,NULL)!=CURLM_OK)return -1;
    }else{
        struct pollfd pf[LIMIT+1];
        for(int i=0;i<n;i++)pf[i]=(struct pollfd){fds[i].fd,fds[i].events==CURL_WAIT_POLLIN?POLLIN:POLLOUT,0};
        if(poll(pf,n,timeout)<0)return errno==EINTR?1:-1;
        for(int i=0;i<n;i++)fds[i].revents=pf[i].revents;
    }
    for(int i=0;i<n && !*error;i++){
        if(!fds[i].revents)continue;
        if(!map[i])accept_one();
        else if(map[i]->id && map[i]->fd==fds[i].fd)dispatch(ctx,map[i],error);
    }
    return 1;
}
