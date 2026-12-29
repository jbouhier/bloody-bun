const { match, compile } = require("path-to-regexp");
const legacy = match("/docs/:section/:id", { decode: decodeURIComponent });
const target = compile("/:section/articles/:id", { encode: encodeURIComponent });
for (const path of ["/docs/getting%20started/42", "/docs/missing"]) {
  const route = legacy(path);
  console.log(route ? target(route.params) : "404");
}
