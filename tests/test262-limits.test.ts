import { expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

test("Test262 caps concurrency and refuses overlap before truncating a report", () => {
  const cwd = mkdtempSync(join(tmpdir(), "bbun-limits-"));
  const report = join(cwd, "report.jsonl");
  const runner = resolve("tools/test262.ts");
  const bin = resolve(process.platform === "win32" ? "bbun.exe" : "bbun");
  const run = (jobs: string) => Bun.spawnSync(["bun", runner], {
    cwd, env: {...process.env, TEST262:cwd, BBUN:bin, JOBS:jobs, REPORT:report}, timeout:5000,
  });
  try {
    mkdirSync(join(cwd, "test"));
    mkdirSync(join(cwd, ".blood"));
    writeFileSync(join(cwd,"test","case.js"), "/*---\nflags: [raw]\n---*/\n0;");
    writeFileSync(report, "preserved");
    const lock = new Database(join(cwd, ".blood", "test262-run.sqlite"));
    try {
      lock.exec("BEGIN EXCLUSIVE");
      const busy = run("3");
      expect(busy.exitCode).toBe(2);
      expect(busy.stderr.toString()).toContain("already running");
      expect(readFileSync(report, "utf8")).toBe("preserved");
    } finally {
      lock.close();
    }
    for (const jobs of ["6","1"]) {
      const next = run(jobs);
      expect(next.stderr.toString()).toBe("");
      expect(next.exitCode).toBe(0);
      expect(next.stdout.toString()).toContain("jobs: " + Math.min(3, Number(jobs)));
      if (!process.env.TIMEOUT) expect(next.stdout.toString()).toContain("timeout: 120000");
      expect(JSON.parse(readFileSync(report, "utf8")).status).toBe("pass");
    }
  } finally {
    rmSync(cwd, {recursive:true,force:true});
  }
});
