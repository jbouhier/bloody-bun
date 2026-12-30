const escape = require("escape-html");
const wrap = require("wordwrap")(12);
for (const text of ["Alice & Bob", "A <long> line of text"]) {
  console.log(wrap(text).split("\n").map(s => "<p>" + escape(s) + "</p>").join(""));
}
