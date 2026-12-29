const fs = require("node:fs");
const args = require("minimist")(process.argv.slice(2));
const pkg = JSON.parse(fs.readFileSync(args.input, "utf8"));
console.log(Object.keys(pkg.dependencies).sort().slice(0, args.limit).join(","));
