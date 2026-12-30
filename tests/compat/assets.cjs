const mime = require("mrmime");
const bytes = require("bytes");
for (const [file, size] of [["logo.svg", 850], ["app.js", 2048], ["data.unknown", 1024]]) {
  console.log(file, mime.lookup(file) || "application/octet-stream", bytes(size));
}
