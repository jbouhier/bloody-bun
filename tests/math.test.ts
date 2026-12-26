import { expect, test } from "bun:test";

function check(source: string, expected: string) {
  const bin = process.env.BBUN ?? (process.platform === "win32" ? "./bbun.exe" : "./bbun");
  const run = Bun.spawnSync([bin, "-e", source]);
  expect(run.stderr.toString()).toBe("");
  expect(run.exitCode).toBe(0);
  expect(run.stdout.toString().trim()).toBe(expected);
}

test("Math constants, methods and tag have standard descriptors", () => {
  check(`const pi=Object.getOwnPropertyDescriptor(Math,"PI");
    console.log(pi.writable,pi.enumerable,pi.configurable,Object.keys(Math).length,Math[Symbol.toStringTag])`,
    "false false false 0 Math");
});

test("powers with a unit base and nonfinite exponent", () => {
  check("console.log(Math.pow(1,NaN),(-1)**Infinity,Math.pow(-1,-Infinity),NaN**0)", "NaN NaN NaN 1");
});

test("half precision rounds ties to even, including subnormals", () => {
  check(`console.log(Math.f16round(1.00048828125),Math.f16round(1.00146484375),
    1/Math.f16round(-(2**-25)),Math.f16round(65520))`, "1 1.001953125 -Infinity Infinity");
});

test("inverse hyperbolic boundaries and random range", () => {
  check(`const r=Math.random();
    console.log(Math.acosh(1),1/Math.asinh(-0),Math.atanh(-1),r>=0 && r<1,Math.random.length)`,
    "0 -Infinity -Infinity true 0");
});

test("precise sum preserves low bits through overflow and cancellation", () => {
  check(`const x=Number.MAX_VALUE;
    console.log(Math.sumPrecise([x,x,1,-x,-x]),1/Math.sumPrecise([]),
      Math.sumPrecise([Infinity,-Infinity]),Math.sumPrecise([1,2**-53,2**-54])>1)`,
    "1 -Infinity NaN true");
});

test("deleting a configurable global removes the binding", () => {
  check('console.log(delete globalThis.Math,typeof Math,Object.hasOwn(globalThis,"Math"))', "true undefined false");
});

test("namespace and user-defined string tags are read dynamically", () => {
  check(`const show=Object.prototype.toString;
    const obj={get [Symbol.toStringTag](){return "Example"}};
    console.log(show.call(Math),show.call(JSON),show.call(Reflect),show.call(obj))`,
    "[object Math] [object JSON] [object Reflect] [object Example]");
});

test("globals distinguish constants from replaceable built-ins", () => {
  check(`const d=Object.getOwnPropertyDescriptor(globalThis,"Infinity");
    console.log(d.writable,d.configurable,d.enumerable,Reflect.deleteProperty(globalThis,"NaN"),
      Object.getOwnPropertyDescriptor(globalThis,"Array").enumerable)`, "false false false false false");
});

test("native functions inherit Object methods through Function.prototype", () => {
  check(`console.log(JSON.parse.hasOwnProperty("prototype"),Math.sin.hasOwnProperty("name"),
    Array.propertyIsEnumerable("length"),JSON.stringify.hasOwnProperty===Object.prototype.hasOwnProperty)`,
    "false true false true");
});
