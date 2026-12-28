// Rebuild the input columns with: bun bench/fixtures/generate-nested.mjs
import {writeFileSync} from "node:fs";
let state = 0x1badb002;
function draw(n) {
  state ^= state << 13;
  state ^= state >>> 17;
  state ^= state << 5;
  return Math.floor((state >>> 0) * n / 4294967296);
}
const ids = Array.from({length:25000}, (_,i) => i);
for (let i=ids.length-1; i>0; --i) {
  const j = draw(i+1);
  [ids[i],ids[j]] = [ids[j],ids[i]];
}
const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const names = ids.map(() => Array.from({length:8+draw(9)}, () => alphabet[draw(alphabet.length)]).join(""));
const scores = ids.map(() => draw(10000));
if (new Set(names).size !== ids.length) throw Error("Duplicate name");
writeFileSync(new URL("nested-input.json",import.meta.url), JSON.stringify({ids,names,scores})+"\n");
