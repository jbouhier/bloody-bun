// Fixed HTTPS cases. Check href too, since search and hash hide empty delimiters.
const origin = "https://example.org";
const paths = ["", "/", "/a", "/start", "/a/b"];
const queries = ["", "?", "?q=1"];
const fragments = ["", "#", "#old"];
const assignments = [
  [" ", "/%20"],
  ["  ", "/%20%20"],
  ["a ", "/a%20"],
  ["a  ", "/a%20%20"],
  [" a", "/%20a"],
  ["a b", "/a%20b"],
  ["/a /", "/a%20/"],
  ["%20", "/%20"],
  ["", "/"],
];

let passed = 0;
let total = 0;
for (const path of paths) {
  for (const query of queries) {
    for (const fragment of fragments) {
      const suffix = query + fragment;
      const base = origin + path + suffix;
      for (const [value, expected] of assignments) {
        const url = new URL(base);
        url.pathname = value;
        total++;
        if (url.pathname === expected && url.href === origin + expected + suffix) {
          passed++;
        } else {
          console.log(base, JSON.stringify(value), "expected", expected, "got", url.pathname, url.href);
        }
      }
    }
  }
}
console.log("URL pathname:", passed + "/" + total);
if (total !== 405 || passed !== total) throw new Error("URL pathname count or result mismatch");
