import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("native errors and subclasses retain constructor, cause and prototype identity",()=>{
  check(`class E extends TypeError {}
    const err=new E("msg",{cause:42});
    console.log(err.constructor===E,err instanceof E,err instanceof TypeError,err instanceof Error,err.cause);
    console.log(Error.isError(err),Error.isError(new Proxy(err,{})),Error.isError(Object.create(Error.prototype)));
    console.log(Object.getPrototypeOf(TypeError)===Error,Object.hasOwn(new Error(),"message"),Object.hasOwn(err,"name"))`,
    ["true true true true 42","true false false","true false false"]);
});
test("stack is an inherited accessor and assignment creates a data property",()=>{
  check(`function make(){return new Error("failure")}
    const err=make(),d=Object.getOwnPropertyDescriptor(Error.prototype,"stack");
    console.log(typeof err.stack,Object.hasOwn(err,"stack"),d.get.call({}));
    err.stack="custom";console.log(err.stack,Object.keys(err).join());delete err.stack;
    console.log(typeof err.stack);try{err.stack=1}catch(e){console.log(e.name)}`,
    ["string false undefined","custom stack","string","TypeError"]);
});
test("AggregateError converts the message and cause before iterating errors",()=>{
  check(`let log=[];const list={*[Symbol.iterator](){log.push("iterate");yield 3}};
    const e=AggregateError(list,{toString(){log.push("message");return "m"}},{get cause(){log.push("cause");return false}});
    console.log(e.errors[0],e.cause,e.toString(),log.join(","));
    console.log(Error.prototype.toString.call({name:"",message:"test"}))`,["3 false AggregateError: m message,cause,iterate","test"]);
});
