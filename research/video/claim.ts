// Rebuild two 33-file fixtures and execute each bundle in bbun, Bun and Node.
import assert from "node:assert/strict"
import { mkdtempSync, readdirSync, rmSync, unlinkSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

const binary = resolve(process.env.BBUN ?? join(import.meta.dir, "../../build/bin/bbun"))
const node = Bun.which("node")
assert(node, "Node is required for the cross-runtime comparison")
const expected = "528"

async function digest(path: string) {
  return new Bun.CryptoHasher("sha256").update(await Bun.file(path).arrayBuffer()).digest("hex")
}

function run(cwd: string, ...cmd: string[]) {
  const { exitCode, stdout, stderr } = Bun.spawnSync({ cmd, cwd, timeout: 10_000 })
  return { status: exitCode, stdout: stdout.toString().trim(), stderr: stderr.toString().trim() }
}

async function fixture(layout: "chain" | "flat") {
  const dir = mkdtempSync(join(tmpdir(), "bbun-claim-"))
  try {
    const deps: number[] = []
    for (let i = 0; i < 32; i++) {
      const source = layout === "chain" && i > 0
        ? `import { v${i - 1} } from "./m${i - 1}.ts";\nexport const v${i}: number = v${i - 1} + ${i + 1};\n`
        : `export const v${i}: number = ${i + 1};\n`
      await Bun.write(join(dir, `m${i}.ts`), source)
      if (layout === "flat" || i === 31) deps.push(i)
    }
    const imports = deps.map(i => `import { v${i} } from "./m${i}.ts";\n`).join("")
    await Bun.write(join(dir, "main.ts"), imports + `console.log(${deps.map(i => "v" + i).join(" + ")});\n`)
    const inputs = readdirSync(dir).filter(f => f.endsWith(".ts")).length
    assert.equal(inputs, 33)
    const runs = []
    const file = join(dir, "bundle.js")
    for (let i = 0; i < 3; i++) {
      const build = run(dir, binary, "build", "main.ts", "--outfile", "bundle.js")
      assert.equal(build.status, 0, build.stderr)
      assert.deepEqual(readdirSync(dir).filter(f => f.endsWith(".js")), ["bundle.js"])
      runs.push({
        sha256: await digest(file), bytes: Bun.file(file).size,
        bbun: run(dir, binary, "bundle.js"),
        bun: run(dir, process.execPath, "bundle.js"),
        node: run(dir, node!, "bundle.js"),
      })
      unlinkSync(file)
    }
    assert.equal(new Set(runs.map(r => r.sha256)).size, 1)
    return { inputs, runs }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const report = {
  version: run(import.meta.dir, binary, "--version").stdout,
  binary: await digest(binary), bun: Bun.version, node: run(import.meta.dir, node, "--version").stdout,
  command: "bbun build main.ts --outfile bundle.js", expected,
  chain: await fixture("chain"), flat: await fixture("flat"),
}
assert.equal(await digest(binary), report.binary, "Binary changed during the test")
for (const layout of ["chain", "flat"] as const) {
  for (const r of report[layout].runs) {
    for (const engine of ["bbun", "bun", "node"] as const) {
      const result = r[engine]
      assert.deepEqual(result, { status: 0, stdout: expected, stderr: "" }, `${layout} / ${engine}: ${result.stderr || result.stdout}`)
    }
  }
  console.log(`${layout}: three identical builds, bbun / Bun / Node returned ${expected}`)
}
await Bun.write(join(import.meta.dir, "claim.json"), JSON.stringify(report, null, 2) + "\n")
