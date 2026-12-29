const defaults = require("json5").parse("{db:{port:5432,host:'local'},debug:false,}");
const overrides = require("ini").parse("[db]\nhost=primary");
const config = require("deepmerge")(defaults, overrides);
console.log(require("fast-json-stable-stringify")(config));
