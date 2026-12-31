import { spawnSync } from "node:child_process";

export const bbun = process.env.BBUN || (process.platform === "win32" ? "./build/bin/bbun.exe" : "./build/bin/bbun");
export const reference = process.execPath;
export function run(binary, ...args) {
  const { stdout, stderr, status, signal, error } = spawnSync(binary, args, {
    encoding: "utf8", timeout: 5000, killSignal: "SIGKILL",
  });
  if (error && error.code !== "ETIMEDOUT") throw error;
  const exit = error?.code ?? signal ?? status;
  const output = stdout.replaceAll("\r\n", "\n");
  if (binary === reference && (exit !== 0 || !output)) throw Error("Invalid reference run: " + exit + " " + stderr);
  return { exit, output, ...(exit !== 0 && { stderr }) };
}
export const version = (await Bun.file("package.blood").text()).match(/version: "([^"]+)"/)[1];
for (const [binary, expected] of [[reference, "1.5.0"], [bbun, version]]) {
  const result = run(binary, "--version");
  if (result.exit !== 0 || result.output.trim() !== expected)
    throw Error(binary + " expected " + expected + ", got " + JSON.stringify(result));
}
