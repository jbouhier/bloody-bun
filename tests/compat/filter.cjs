const parse = require("querystringify").parse;
const records = [{ score: 3, tag: "a b" }, { score: 5, tag: "a b" }, { score: 6, tag: "c" }];
for (const input of ["tag=a+b&min=4", "tag=c&min=3", "tag=x&min=1"]) {
  const q = parse(input);
  console.log(JSON.stringify(records.filter(r => r.tag === q.tag && r.score >= Number(q.min))));
}
