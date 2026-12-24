import {test, expect} from "bun:test";
const run = (...args:string[]) => Bun.spawnSync(["./bun-blood", ...args]);
for(const code of ["1+2", "Bun.escapeHTML(\"😅<>&'\\\"\")", "Bun.escapeHTML('')", "Bun.nanoseconds() >= 0", "Bun.sleepSync(1)", "JSON.stringify([1,2])"]){
  test(code,()=>{
    const p=run("-p",code);
    expect(p.exitCode).toBe(0);
    expect(p.stdout.toString()).toBe(Bun.spawnSync(["bun","-p",code]).stdout.toString());
  });
}
test("status and diagnostics",()=>{
  expect(run("-e","process.exitCode=7").exitCode).toBe(7);
  expect(run("-p").exitCode).toBe(2);
  expect(run("missing.js").exitCode).toBe(1);
  expect(run("-e","throw Error('oops')").stderr.toString()).toContain("oops");
  expect(run("-e","Bun.sleepSync(-1)").exitCode).toBe(1);
});
test("file execution",()=>{
  for(const prefix of [[],["run"]]) expect(run(...prefix,"bench/example.js","hello").stdout.toString()).toBe("hello\n");
});
test("CommonJS, files and test command",()=>{
  const p=run("test","bench/fixtures/check.cjs");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString()).toContain("pass read JSON");
  expect(run("test","bench/example.js").exitCode).toBe(1);
});
test("ES modules preserve live bindings through re-exports",()=>{
  const result=run("bench/fixtures/esm.mjs");
  expect(result.exitCode).toBe(0);
  expect(result.stdout.toString()).toBe("42 2 true\n");
});
