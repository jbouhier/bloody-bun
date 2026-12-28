const {ids,names,scores} = require("./nested-input.json");
const rows = Array.from({length:25000}, (_,i) => ({
  id:ids[i], profile:{name:names[i],score:scores[i]}
}));
const json = JSON.stringify(rows);
const parsed = JSON.parse(json);
let checksum = 0;
for (let i = 0; i < parsed.length; i++) {
  checksum += parsed[i].id * (i+1) + parsed[i].profile.score + (parsed[i].profile.name === names[i] ? 1 : 0);
}
if (checksum !== 3898291333121) throw Error("Bad checksum");
console.log(checksum);
