import { test, expect } from "bun:test";

async function run(code:string){
  const p=Bun.spawn(["./bbun","-e",code],{stdout:"pipe",stderr:"pipe"});
  const timeout=setTimeout(()=>p.kill(),4000);
  try{
    const [status,out,err]=await Promise.all([p.exited,p.stdout.text(),p.stderr.text()]);
    expect(err).toBe("");
    expect(status).toBe(0);
    return out;
  }finally{clearTimeout(timeout)}
}

test("text requests, headers and one-shot JSON bodies",async()=>{
  expect(await run(`
    const r=Response.json({n:42},{status:201,headers:{"X-Tag":"a"}});
    const copy=r.clone();
    console.log(r.status,r.ok,r.headers.get("x-TAG"),(await copy.json()).n);
    console.log(await r.text(),r.bodyUsed);
    try{await r.text()}catch(e){console.log(e.name)}
    try{new Headers({"x":"a\\r\\nb"})}catch(e){console.log(e.name)}
  `)).toBe('201 true a 42\n{"n":42} true\nTypeError\nTypeError\n');
});

test("fetch overlaps timers and other requests, supports POST and HTTP errors",async()=>{
  const server=Bun.serve({hostname:"127.0.0.1",port:0,async fetch(req){
    const path=new URL(req.url).pathname;
    if(path==="/slow"){await Bun.sleep(100);return new Response("slow")}
    if(path==="/echo")return Response.json({method:req.method,h:req.headers.get("x-example"),body:await req.text()});
    return new Response("missing",{status:404});
  }});
  try{
    expect(await run(`
      const base="${server.url}";
      const slow=fetch(base+"slow").then(r=>r.text());
      setTimeout(()=>console.log("timer"),1);
      const r=await fetch(base+"echo",{method:"POST",body:"hi🙂",headers:{"X-example":"a"}});
      const data=await r.json();
      const bad=await fetch(base+"missing");
      const last=await slow;
      console.log(data.method,data.h,data.body,bad.ok,bad.status,await bad.text(),last);
    `)).toBe("timer\nPOST a hi🙂 false 404 missing slow\n");
  }finally{server.stop(true)}
});

test("fetch rejects unsupported protocols and closed ports",async()=>{
  const server=Bun.serve({hostname:"127.0.0.1",port:0,fetch(){return new Response("unused")}});
  const url=String(server.url);
  server.stop(true);
  expect(await run(`
    for(const url of ["file:///tmp/no","${url}"]){
      try{await fetch(url)}catch(e){console.log(e.name)}
    }
  `)).toBe("TypeError\nTypeError\n");
});
