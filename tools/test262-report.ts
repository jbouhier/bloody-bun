// bun tools/test262-report.ts <results.jsonl> [baseline.jsonl] > report.md
import { readFileSync } from "node:fs";

type Scenario = {file:string, mode:string, status:string, detail:string};
type Count = {total:number, passed:number};
const [path = ".blood/test262-results.jsonl", base] = Bun.argv.slice(2);

function read(path:string) {
  const rows=new Map<string,Scenario>();
  for(const line of readFileSync(path,"utf8").split("\n")) {
    if(!line) continue;
    const row=JSON.parse(line) as Scenario;
    const key=JSON.stringify([row.file,row.mode]);
    if(!row.file || !row.mode || !row.status || rows.has(key)) throw Error("Invalid or duplicate scenario "+key);
    rows.set(key,row);
  }
  if(!rows.size) throw Error("Empty report "+path);
  return rows;
}

function rank(counts:Map<string,number>) {
  return [...counts].sort(([a,x],[b,y])=>y-x || a.localeCompare(b));
}

function add(counts:Map<string,number>, name:string) {
  counts.set(name,(counts.get(name)??0)+1);
}

const rows=read(path);
const earlier=base ? read(base) : undefined;
const areas=new Map<string,Count>(), status=new Map<string,number>(), failures=new Map<string,number>();
const regressed:Scenario[]=[];
let passed=0, fixed=0, matched=0;
const files=new Set<string>();
for(const [key,row] of rows) {
  files.add(row.file);
  const success=row.status==="pass";
  if(success) passed++;
  add(status,row.status);
  const [area,sub]=row.file.split("/");
  const count=areas.get(area)??{total:0,passed:0};
  count.total++;
  if(success) count.passed++;
  else add(failures,sub.endsWith(".js")?area:area+"/"+sub);
  areas.set(area,count);
  const prev=earlier?.get(key);
  if(prev) {
    matched++;
    if(prev.status==="pass" && !success) regressed.push(row);
    if(prev.status!=="pass" && success) fixed++;
  }
}

const percent=({total,passed}:Count)=>(100*passed/total).toFixed(2)+"%";
console.log("# Test262 results\n");
console.log(passed+" of "+rows.size+" scenarios passed ("+percent({passed,total:rows.size})+").");
console.log((rows.size-passed)+" failed. The run covered "+files.size+" files.\n");
if(earlier) {
  console.log("Compared "+matched+" scenarios by file and mode. "+fixed+" started passing and "+regressed.length+" stopped passing.");
  console.log((rows.size-matched)+" were added and "+(earlier.size-matched)+" were removed.\n");
}
console.log("## Coverage\n\n| Area | Passed | Failed | Total | Rate |\n| --- | ---: | ---: | ---: | ---: |");
for(const [name,c] of [...areas].sort(([a],[b])=>a.localeCompare(b))) {
  console.log(["",name,c.passed,c.total-c.passed,c.total,percent(c),""].join(" | "));
}
console.log("\n## Outcomes\n\n| Outcome | Scenarios |\n| --- | ---: |");
for(const [name,n] of rank(status)) console.log(["",name,n,""].join(" | "));
console.log("\n## Largest groups of failures\n\n| Directory | Failed |\n| --- | ---: |");
for(const [name,n] of rank(failures).slice(0,20)) console.log(["",name,n,""].join(" | "));
if(regressed.length) {
  console.log("\n## Previously passing scenarios\n\n| Scenario | Mode | Outcome |\n| --- | --- | --- |");
  for(const r of regressed.sort((a,b)=>a.file.localeCompare(b.file)||a.mode.localeCompare(b.mode))) {
    console.log(["",r.file.replaceAll("|","\\|"),r.mode,r.status,""].join(" | "));
  }
}
