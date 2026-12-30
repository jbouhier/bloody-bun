const parse = require("range-parser");
const data = "0123456789";
for (const header of ["bytes=2-5", "bytes=-2", "bytes=20-30", "bytes=0-1,8-9"]) {
  const ranges = parse(data.length, header);
  console.log(header, ranges === -1 ? "416" : ranges.map(r => data.slice(r.start, r.end + 1)).join("|"));
}
