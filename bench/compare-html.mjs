// Run from the repo root with paths to two bbun builds.
const [before, after, count = "30", variedCount = "100"] = Bun.argv.slice(2);
const binaries = ["bun", before, after];
if (!before || !after || ![count, variedCount].every(x => Number.isSafeInteger(+x) && +x > 0)) {
  throw Error("Usage: bun bench/compare-html.mjs BEFORE AFTER [runs] [variedRuns]");
}
const cases = (await Bun.file("site/public/modules.json").json()).results.map(({name, code}) => ({name, code}));
const escape = await Bun.file("bench/fixtures/escape.js").text();
for (const suite of ["html", "boundary"]) {
  for (const fixture of await Bun.file(`bench/fixtures/${suite}.json`).json()) {
    cases.push({name: fixture.name, code: `const fixtures=${JSON.stringify([fixture])};\n${escape}`});
  }
}
cases.push({name: "changing inputs", code: await Bun.file("bench/fixtures/escape-varied.js").text(), runs: +variedCount});
const samples = {};
for (const {name, code, runs = +count} of cases) {
  const rows = binaries.map(() => []);
  for (let i = 0; i < runs + 5; i++) {
    for (let k = 0; k < binaries.length; k++) {
      const j = (i + k) % binaries.length;
      const result = Bun.spawnSync([binaries[j], "-e", code]);
      if (result.exitCode !== 0) throw Error(name + "\n" + result.stderr);
      const [ns] = JSON.parse(result.stdout.toString());
      if (!Number.isFinite(ns) || ns <= 0) throw Error(name);
      if (i >= 5) rows[j].push(ns);
    }
  }
  samples[name] = rows;
}
console.log(JSON.stringify(samples));
