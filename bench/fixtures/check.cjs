const {test,expect}=require("bun:test");
test("resolve and cache local modules",()=>{
  const mod=require("./module");
  expect(mod.answer).toBe(42);
  expect(mod).toBe(require("./module.js"));
  expect(()=>require("./missing")).toThrow();
});
test("read JSON and UTF-8",async ()=>{
  const file=Bun.file("bench/fixtures/data.json");
  expect(await file.exists()).toBe(true);
  expect((await file.json()).n).toBe(42);
  expect(await file.text()).toContain("42");
});
