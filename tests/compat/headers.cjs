const contentType = require("content-type");
const vary = require("vary");
for (const raw of ["text/html; charset=utf-8", "application/json"]) {
  const info = contentType.parse(raw);
  const header = vary.append("Origin", ["Origin", "Accept-Encoding"]);
  console.log(info.type, info.parameters.charset || "default", header);
}
