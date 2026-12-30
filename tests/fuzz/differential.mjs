import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";
import { generate } from "./generate.mjs";

const { values } = parseArgs({
  args: process.argv.slice(2),
  options: { seed: { type: "string" }, count: { type: "string" } },
});
function integer(raw, min) {
  if (!/^\d+$/.test(raw) || Number(raw) < min || Number(raw) > 0xffffffff)
    throw Error("Expected an integer from " + min + " to 4294967295");
  return Number(raw);
}
const start = integer(values.seed ?? "0", 0);
const count = integer(values.count ?? (values.seed === undefined ? "100" : "1"), 1);
if (start + count > 2 ** 32) throw Error("Seed range exceeds uint32");
const bbun = process.env.BBUN || (process.platform === "win32" ? "./build/bin/bbun.exe" : "./build/bin/bbun");
const reference = process.execPath;
function run(binary, ...args) {
  const { stdout, stderr, status, signal, error } = spawnSync(binary, args, {
    encoding: "utf8", timeout: 5000, killSignal: "SIGKILL",
  });
  if (error && error.code !== "ETIMEDOUT") throw error;
  const exit = error?.code ?? signal ?? status;
  const output = stdout.replaceAll("\r\n", "\n");
  if (binary === reference && (exit !== 0 || !output)) throw Error("Invalid reference run: " + exit + " " + stderr);
  return { exit, output, ...(exit !== 0 && { stderr }) };
}
const version = (await Bun.file("package.blood").text()).match(/version: "([^"]+)"/)[1];
for (const [binary, expected] of [[reference, "1.5.0"], [bbun, version]]) {
  const result = run(binary, "--version");
  if (result.exit !== 0 || result.output.trim() !== expected)
    throw Error(binary + " expected " + expected + ", got " + JSON.stringify(result));
}

function compare(source) {
  const bun = run(reference, "-e", source);
  const actual = run(bbun, "-e", source);
  if (bun.exit !== actual.exit || bun.output !== actual.output) return { bun, bbun: actual };
}

for (let seed = start; seed < start + count; seed++) {
  const { group, inputs, render } = generate(seed);
  const failure = compare(render(inputs));
  if (!failure) continue;
  console.error(group + " mismatch. Replay with task fuzz -- --seed " + seed);
  // Greedily delete inputs, keeping the same exit outcome. Avoid repeating timeouts.
  let reduced = failure;
  if (failure.bbun.exit !== "ETIMEDOUT") {
    for (let i = inputs.length - 1; i >= 0; i--) {
      const candidate = compare(render(inputs.toSpliced(i, 1)));
      if (candidate && candidate.bbun.exit === failure.bbun.exit) {
        inputs.splice(i, 1);
        reduced = candidate;
      }
    }
  }
  console.error(render(inputs));
  console.error(JSON.stringify(reduced, null, 2));
  process.exit(1);
}
console.log("Bun 1.5.0 vs bbun " + version + ": " + count + " passed, seeds " + start + ".." + (start + count - 1));
