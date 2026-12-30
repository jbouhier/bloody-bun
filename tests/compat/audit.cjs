const parse = require("json5").parse;
const config = parse('{/* external */ "port": 8080, "public": true}');
const local = parse('{"port": 3000, "public": false}');
for (const key of Object.keys(local)) {
  if (local[key] !== config[key]) console.log(key, local[key], "=>", config[key]);
}
