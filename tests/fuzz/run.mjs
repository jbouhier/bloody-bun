import { spawnSync } from "node:child_process";
import { groups } from "./cases.mjs";

const packageVersion = (await Bun.file("package.blood").text()).match(/version: "([^"]+)"/)[1];
const bbun = process.platform === "win32" ? "./build/bin/bbun.exe" : "./build/bin/bbun";
const sums = ["empty: 0", "none positive: 0", "all positive: 7", "alternating: 13", "repeated positives: 12", "last positive: 1"];
const total = sums.length + Object.values(groups).flat().length;
if (total !== 100) throw new Error("Expected 100 cases, got " + total);

function run(binary, ...args) {
  const { stdout, stderr, status, error, signal } = spawnSync(binary, args, {
    encoding: "utf8",
    timeout: 5000,
  });
  if (error || status !== 0) {
    throw new Error([error || signal || status, stderr].join(" ").trim());
  }
  return stdout.replaceAll("\r\n", "\n").trimEnd();
}

let failed = false;
for (const [binary, version] of [[process.execPath, "1.5.0"], [bbun, packageVersion]]) {
  const actualVersion = run(binary, "--version");
  if (actualVersion !== version) throw new Error(`${binary} expected ${version}, got ${actualVersion}`);
  console.log(binary, version);
  let passed = 0;
  if (run(binary, "tests/fuzz/conditional-sums.js") !== sums.join("\n")) {
    throw new Error("Unexpected conditional sum output");
  }
  passed += sums.length;
  console.log("sums 6/6");
  for (const [group, cases] of Object.entries(groups)) {
    const before = passed;
    for (const [name, source, expected] of cases) {
      const body = group === "async" ? source : `report(${source})`;
      try {
        const output = run(binary, "-e", `function report(x){console.log(JSON.stringify(x))}\n${body}`);
        if (output === JSON.stringify(expected)) passed++;
        else console.log(`  ${name} expected ${JSON.stringify(expected)}, got ${output || "(no output)"}`);
      } catch (e) {
        console.log(`  ${name} failed: ${e.message}`);
      }
    }
    console.log(`${group} ${passed-before}/${cases.length}`);
  }
  console.log(`total ${passed}/${total}`);
  if (passed !== total) failed = true;
}
if (failed) process.exitCode = 1;
