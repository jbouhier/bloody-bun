// Run with bun tools/test262.ts [test path prefixes...]. One process per scenario.
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { Database } from "bun:sqlite";

const root = resolve(process.env.TEST262 ?? ".blood/test262");
const bin = resolve(process.env.BBUN ?? (process.platform === "win32" ? "bbun.exe" : "bbun"));
const report = resolve(process.env.REPORT ?? ".blood/test262-results.jsonl");
const requestedJobs = Number(process.env.JOBS ?? 3);
const timeout = Number(process.env.TIMEOUT ?? 120000);
if (![requestedJobs, timeout].every(n => Number.isSafeInteger(n) && n > 0)) throw Error("Invalid JOBS or TIMEOUT");
const jobs = Math.min(3, requestedJobs);

// The OS releases SQLite's exclusive lock even if the runner is killed.
// Acquire before scanning or opening the output, including for filtered runs.
mkdirSync(".blood", {recursive:true});
const lock = new Database(".blood/test262-run.sqlite");
lock.exec("PRAGMA busy_timeout=0");
try {
  lock.exec("BEGIN EXCLUSIVE");
} catch (error) {
  if ((error as {code?:string}).code !== "SQLITE_BUSY") throw error;
  console.error("Test262 is already running in this checkout.");
  process.exit(2);
}
const prefixes = Bun.argv.slice(2);
const files = Array.from(new Bun.Glob("**/*.js").scanSync({cwd:join(root,"test")}))
  .map(path => path.replaceAll("\\","/"))
  .filter(path => !path.includes("_FIXTURE") && (!prefixes.length || prefixes.some(p => path.startsWith(p))))
  .sort();
if (!files.length || !await Bun.file(bin).exists()) throw Error("Missing executable or no matching tests");
// Resume from an immutable report produced by the same executable and suite.
// Keep the input untouched, even if this run is interrupted too.
type Previous = { file:string, mode:string, status:string, detail:string };
const previous = new Map<string,Previous>();
const resume = process.env.RESUME;
if (resume) {
  if (resolve(resume) === report) throw Error("RESUME and REPORT must be distinct paths");
  const lines = readFileSync(resume,"utf8").split("\n");
  lines.pop(); // An interrupted final line may be incomplete.
  for (const line of lines) {
    const row = JSON.parse(line) as Previous;
    const id = row.file+"\0"+row.mode;
    if (previous.has(id) || !row.status) throw Error("Invalid or duplicate record in "+resume);
    previous.set(id,row);
  }
}
const dir = mkdtempSync(join(tmpdir(), "bbun-test262-"));
mkdirSync(dirname(report), {recursive:true});
// Reusing a report for a smaller run must discard all previous scenarios.
writeFileSync(report, "");
const out = Bun.file(report).writer();
const helpers = new Map<string,string>();
function harness(includes: string[]) {
  const id = JSON.stringify(includes);
  if (!helpers.has(id)) {
    const path = join(dir,helpers.size+".js");
    writeFileSync(path, includes.map(name => readFileSync(join(root,"harness",name),"utf8")).join("\n;\n"));
    helpers.set(id,path);
  }
  return helpers.get(id)!;
}
let next = 0, total = 0, passed = 0;
const counts: Record<string,number> = {};
function record(file:string, mode:string, status:string, detail="") {
  total++;
  if (status==="pass") passed++;
  counts[status]=(counts[status]??0)+1;
  out.write(JSON.stringify({file,mode,status,detail:detail.slice(0,500)})+"\n");
  if (total%5000===0) { out.flush(); console.log({total,passed,file}); }
}
async function worker() {
  while (next<files.length) {
    const file=files[next++];
    const path=join(root,"test",file);
    const source=readFileSync(path,"utf8");
    let meta;
    try {
      const yaml=source.match(/\/\*---([\s\S]*?)---\*\//)?.[1];
      if (!yaml) throw Error("Missing frontmatter");
      meta=Bun.YAML.parse(yaml) as { flags?:string[],includes?:string[],negative?:{phase:string,type:string} };
    } catch(e) { record(file,"unknown","metadata",String(e)); continue; }
    const flags=meta.flags??[];
    // Raw suppresses the harness. A raw module still uses module grammar.
    const modes=flags.includes("module")?["module"]:flags.includes("raw")?["raw"]:
      flags.includes("onlyStrict")?["strict"]:flags.includes("noStrict")?["sloppy"]:["sloppy","strict"];
    const asyncTest=flags.includes("async");
    const negative=meta.negative;
    const parseOnly=negative?.phase==="parse" || negative?.phase==="early";
    const helpers=flags.includes("raw") || parseOnly ? [] :
      ["sta.js","assert.js",...(asyncTest?["doneprintHandle.js"]:[]),...(meta.includes??[])];
    for (const mode of modes) {
      const cached = previous.get(file+"\0"+mode);
      if (cached && cached.status!=="timeout" && cached.status!=="host") {
        record(file,mode,cached.status,cached.detail);
        continue;
      }
      try {
        const child=Bun.spawn([bin,"--test262",path,mode,harness(helpers),parseOnly?"parse":flags.includes("CanBlockIsFalse")?"nonblocking":"run"],
          {stdin:"ignore",stdout:"pipe",stderr:"pipe"});
        let expired=false;
        const timer=setTimeout(()=>{expired=true; child.kill("SIGKILL")},timeout);
        const [code,stdout,stderr]=await Promise.all([child.exited,child.stdout.text(),child.stderr.text()]);
        clearTimeout(timer);
        const [phase,kind]=stderr.trim().split(/\s+/,2);
        if (expired) record(file,mode,"timeout");
        else if (child.signalCode) record(file,mode,"crash",child.signalCode+" "+stderr);
        else if (code===1 && negative && phase===(parseOnly?"parse":negative.phase) && kind===negative.type)
          record(file,mode,"pass");
        else if (code!==0) record(file,mode,["parse","resolution","runtime","harness"].includes(phase)?phase:"host",stderr);
        else if (negative) record(file,mode,"missing-error",negative.phase+" "+negative.type);
        else if (asyncTest && (!stdout.includes("Test262:AsyncTestComplete") || stdout.includes("Test262:AsyncTestFailure")))
          record(file,mode,"async",stdout);
        else record(file,mode,"pass");
      } catch(e) {record(file,mode,"host",String(e))}
    }
  }
}
try {
  console.log({files:files.length,bin,jobs,timeout,report,resume});
  await Promise.all(Array.from({length:jobs},worker));
} finally {
  await out.end();
  rmSync(dir,{recursive:true,force:true});
  lock.close();
}
console.log({total,passed,counts});
if (passed!==total) process.exitCode=1;
