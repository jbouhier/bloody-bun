#include <JavaScriptCore/JavaScript.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <errno.h>

// One context per CLI invocation. Blood owns the HTML transformation.
extern uintptr_t bb_escape(const JSChar *, size_t);
static uint64_t start;

uintptr_t bb_string(const JSChar *s, size_t n) {
    return (uintptr_t)JSStringCreateWithCharacters(s, n);
}

static void output(FILE *stream, JSStringRef s) {
    size_t cap = JSStringGetMaximumUTF8CStringSize(s);
    char *buf = malloc(cap);
    if (!buf) abort();
    size_t n = JSStringGetUTF8CString(s, buf, cap);
    if (n) fwrite(buf, 1, n - 1, stream);
    fputc('\n', stream);
    free(buf);
}

#define CALLBACK(name) static JSValueRef name(JSContextRef ctx, JSObjectRef fn, JSObjectRef self, size_t n, const JSValueRef args[], JSValueRef *error)
static JSObjectRef err_fn;
uintptr_t bb_utf8(const char *s) {
    return (uintptr_t)JSStringCreateWithUTF8CString(s);
}

extern uintptr_t bb_load(const char *, size_t, const char *, size_t, uint8_t);

static char *utf8_copy(JSContextRef ctx,JSValueRef value,size_t *len) {
    JSStringRef str=JSValueToStringCopy(ctx,value,NULL);
    if(!str)return NULL;
    size_t cap=JSStringGetMaximumUTF8CStringSize(str);
    char *buf=malloc(cap);
    size_t used=buf?JSStringGetUTF8CString(str,buf,cap):0;
    JSStringRelease(str);
    if(!used){free(buf);return NULL;}
    *len=used-1;
    return buf;
}

CALLBACK(load) {
    if (n != 3 || !JSValueIsString(ctx,args[0]) || !JSValueIsString(ctx,args[1]) ||
        !JSValueIsNumber(ctx,args[2])) return JSValueMakeNull(ctx);
    size_t lengths[2];
    char *words[2]={utf8_copy(ctx,args[0],lengths),utf8_copy(ctx,args[1],lengths+1)};
    if(!words[0] || !words[1]){
        free(words[0]);
        free(words[1]);
        return JSValueMakeNull(ctx);
    }
    double mode = JSValueToNumber(ctx, args[2], error);
    JSStringRef json = (JSStringRef)bb_load(words[0], lengths[0], words[1], lengths[1],
                                           mode >= 0 && mode <= 14 ? (uint8_t)mode : 0);
    free(words[0]);
    free(words[1]);
    if (!json) return JSValueMakeNull(ctx);
    JSValueRef result = JSValueMakeFromJSONString(ctx, json);
    JSStringRelease(json);
    return result ? result : JSValueMakeNull(ctx);
}
extern uintptr_t bb_disk_read(uintptr_t,const char *,size_t);
extern uint8_t bb_disk_write(const char *,size_t,const uint8_t *,size_t,uint8_t);

uintptr_t bb_bytes(uintptr_t context,const uint8_t *src,size_t len) {
    JSContextRef ctx=(JSContextRef)context;
    JSObjectRef array=JSObjectMakeTypedArray(ctx,kJSTypedArrayTypeUint8Array,len,NULL);
    if(array && len){
        void *out=JSObjectGetTypedArrayBytesPtr(ctx,array,NULL);
        if(!out)return 0;
        memcpy(out,src,len);
    }
    return (uintptr_t)array;
}

CALLBACK(disk) {
    JSValueRef result=JSValueMakeNull(ctx);
    if(n<2 || !JSValueIsString(ctx,args[0]) || !JSValueIsNumber(ctx,args[1]))return result;
    double mode=JSValueToNumber(ctx,args[1],error);
    size_t path_len=0,len=0;
    char *path=utf8_copy(ctx,args[0],&path_len);
    if(!path)return result;
    if(mode==0){
        JSValueRef bytes=(JSValueRef)bb_disk_read((uintptr_t)ctx,path,path_len);
        if(bytes)result=bytes;
    }else if(n==3 && mode>=1 && mode<=4 && mode==(int)mode){
        char *text=NULL;
        const uint8_t *data=NULL;
        if(JSValueIsString(ctx,args[2])){
            text=utf8_copy(ctx,args[2],&len);
            data=(const uint8_t *)text;
        }else if(JSValueGetTypedArrayType(ctx,args[2],error)==kJSTypedArrayTypeUint8Array){
            JSObjectRef view=JSValueToObject(ctx,args[2],error);
            JSObjectRef buffer=JSObjectGetTypedArrayBuffer(ctx,view,error);
            if(!buffer || *error)goto done;
            size_t offset=JSObjectGetTypedArrayByteOffset(ctx,view,error);
            len=JSObjectGetTypedArrayByteLength(ctx,view,error);
            size_t capacity=JSObjectGetArrayBufferByteLength(ctx,buffer,error);
            if(*error || offset>capacity || len>capacity-offset)goto done;
            // Keep the backing pointer local to this call. No JavaScriptCore
            // APIs run while the synchronous Blood writer borrows its bytes.
            const uint8_t *base=JSObjectGetArrayBufferBytesPtr(ctx,buffer,error);
            if(*error || (!base && len))goto done;
            data=len?base+offset:(const uint8_t *)"";
        }
        if(data && bb_disk_write(path,path_len,data,len,(uint8_t)mode))
            result=JSValueMakeNumber(ctx,(double)len);
        free(text);
    }
done:
    free(path);
    return result;
}

CALLBACK(log_line) {
    if (n) {
        JSStringRef s = JSValueToStringCopy(ctx, args[0], error);
        if (s) {
            output(fn == err_fn ? stderr : stdout, s);
            JSStringRelease(s);
        }
    }
    return JSValueMakeUndefined(ctx);
}

extern uint64_t bb_dirname_end(const JSChar *, size_t);
CALLBACK(dirname_end) {
    if (!n || !JSValueIsString(ctx, args[0])) return JSValueMakeUndefined(ctx);
    JSStringRef path = JSValueToStringCopy(ctx, args[0], error);
    if (!path) return JSValueMakeUndefined(ctx);
    uint64_t end = bb_dirname_end(JSStringGetCharactersPtr(path), JSStringGetLength(path));
    JSStringRelease(path);
    return JSValueMakeNumber(ctx, (double)end);
}

CALLBACK(escape) {
    if (!n) return JSValueMakeUndefined(ctx);
    JSStringRef s = JSValueToStringCopy(ctx, args[0], error);
    if (!s) return JSValueMakeUndefined(ctx);
    JSStringRef result = (JSStringRef)bb_escape(JSStringGetCharactersPtr(s), JSStringGetLength(s));
    JSStringRelease(s);
    if (!result) return args[0];
    JSValueRef value = JSValueMakeString(ctx, result);
    JSStringRelease(result);
    return value;
}

CALLBACK(now) {
    return JSValueMakeNumber(ctx, clock_gettime_nsec_np(CLOCK_MONOTONIC) - start);
}

static void sleep_ms(double ms) {
    if (ms > 0 && ms <= INT32_MAX) {
        int t = (int)ms;
        struct timespec d = { t / 1000, (t % 1000) * 1000000L };
        while (nanosleep(&d, &d) && errno == EINTR) {}
    }
}

CALLBACK(delay) {
    sleep_ms(n ? JSValueToNumber(ctx, args[0], error) : 0);
    return JSValueMakeUndefined(ctx);
}

static JSObjectRef bind_fn(JSContextRef ctx, const char *name, JSObjectCallAsFunctionCallback cb) {
    JSStringRef key = JSStringCreateWithUTF8CString(name);
    JSObjectRef fn = JSObjectMakeFunctionWithCallback(ctx, key, cb);
    JSObjectSetProperty(ctx, JSContextGetGlobalObject(ctx), key, fn,
        kJSPropertyAttributeReadOnly | kJSPropertyAttributeDontEnum | kJSPropertyAttributeDontDelete, NULL);
    JSStringRelease(key);
    return fn;
}

static JSValueRef eval(JSContextRef ctx, const char *code, const char *name, JSValueRef *error) {
    JSStringRef src = JSStringCreateWithUTF8CString(code);
    JSStringRef url = JSStringCreateWithUTF8CString(name);
    JSValueRef result = JSEvaluateScript(ctx, src, NULL, url, 1, error);
    JSStringRelease(src);
    JSStringRelease(url);
    return result;
}

extern JSValueRef bb_listen(JSContextRef,JSObjectRef,JSObjectRef,size_t,const JSValueRef[],JSValueRef *);
extern JSValueRef bb_reply(JSContextRef,JSObjectRef,JSObjectRef,size_t,const JSValueRef[],JSValueRef *);
extern JSValueRef bb_stop(JSContextRef,JSObjectRef,JSObjectRef,size_t,const JSValueRef[],JSValueRef *);
extern void bb_close_server(JSContextRef);
extern JSValueRef bb_fetch(JSContextRef,JSObjectRef,JSObjectRef,size_t,const JSValueRef[],JSValueRef *);
extern int bb_poll_fetch(JSContextRef,int,JSValueRef *);
extern void bb_close_fetch(JSContextRef);

static void drain(JSContextRef ctx, JSValueRef *error) {
    JSValueRef value = eval(ctx, "globalThis.__tick", "timers", error);
    if (*error || !JSValueIsObject(ctx,value)) return;
    JSObjectRef tick = JSValueToObject(ctx,value,error);
    if (*error || !JSObjectIsFunction(ctx,tick)) return;
    JSValueProtect(ctx,tick);
    while (!*error) {
        JSValueRef result = JSObjectCallAsFunction(ctx,tick,NULL,0,NULL,error);
        if (*error || !JSValueIsNumber(ctx,result)) break;
        double ms = JSValueToNumber(ctx,result,error);
        if (!(ms >= -1 && ms <= INT32_MAX)) break;
        if (bb_poll_fetch(ctx,(int)ms,error)) continue;
        if (ms < 0) break;
        sleep_ms(ms);
    }
    JSValueUnprotect(ctx,tick);
}

uint16_t bb_run(const char *init, const char *src, const char *name, uint8_t mode) {
    start = clock_gettime_nsec_np(CLOCK_MONOTONIC);
    // Favor the smaller VM profile for short-lived CLI jobs. Preserve explicit overrides.
    setenv("JSC_forceMiniVMMode", "true", 0);
    // Short CLI loops benefit from earlier optimizing compilation.
    setenv("JSC_thresholdForOptimizeAfterWarmUp", "100", 0);
    JSGlobalContextRef ctx = JSGlobalContextCreate(NULL);
    bind_fn(ctx, "__out", log_line);
    err_fn = bind_fn(ctx, "__err", log_line);
    bind_fn(ctx, "__escape", escape);
    bind_fn(ctx, "__dirnameEnd", dirname_end);
    bind_fn(ctx, "__load", load);
    bind_fn(ctx, "__disk", disk);
    bind_fn(ctx, "__now", now);
    bind_fn(ctx, "__sleep", delay);
    bind_fn(ctx, "__fetch", bb_fetch);
    bind_fn(ctx, "__listen", bb_listen);
    bind_fn(ctx, "__reply", bb_reply);
    bind_fn(ctx, "__stop", bb_stop);
    JSValueRef error = NULL;
    eval(ctx, init, "bootstrap", &error);
    JSValueRef result = error ? NULL : eval(ctx, src, name, &error);
    if (mode == 1 && !error) {
        JSStringRef value = JSValueToStringCopy(ctx, result, &error);
        if (value) { output(stdout, value); JSStringRelease(value); }
    }
    fflush(stdout);
    if (!error) drain(ctx,&error);
    int status = 0;
    if (!error) {
        // Test mode adds a no-match result outside the process exit-code range.
        const char *exitExpr = mode == 2
            ? "globalThis.__waiting ? 1 : globalThis.__filtered && process.exitCode === 0 ? 256 : process.exitCode"
            : "globalThis.__waiting ? 1 : process.exitCode";
        JSValueRef exitCode = eval(ctx, exitExpr, "exit", &error);
        if (!error) {
            double code = JSValueToNumber(ctx, exitCode, &error);
            status = code >= 0 && code <= 255 + (mode == 2) ? (int)code : 1;
        }
    }
    if (error) {
        fprintf(stderr, "%s: ", name);
        JSStringRef msg = JSValueToStringCopy(ctx, error, NULL);
        if (msg) { output(stderr, msg); JSStringRelease(msg); }
        else fputs("uncaught exception\n", stderr);
        status = 1;
    }
    bb_close_server(ctx);
    bb_close_fetch(ctx);
    JSGlobalContextRelease(ctx);
    return status;
}
