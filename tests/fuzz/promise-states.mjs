import { chains, exerciseChain, expectedChain } from "./promise-chains.mjs";
import { groups, exerciseGroup, expectedGroup } from "./promise-groups.mjs";
import { bbun, reference, run } from "./engines.mjs";

// Enumerate every prefix, shortest first. Letters are also the replay format.
const actions = "FRTMABSDEG";
function* traces(prefix, depth) {
  if (!depth) { yield prefix; return; }
  for (const op of actions) yield* traces(prefix + op, depth - 1);
}

// Independent FIFO model. Adoption locks the resolver immediately but only
// settles when the queued thenable runs. Observers may attach in between.
function expected(trace) {
  let state = "pending";
  const waiting = [], queue = [], log = [];
  function observe(id) {
    if (state === "pending" || state === "adopting") waiting.push(id);
    else queue.push(id + state);
  }
  function settle(outcome) {
    state = outcome;
    for (const id of waiting) queue.push(id + state);
    waiting.length = 0;
  }
  function step(op, id) {
    if (op === "T") observe(id);
    else if (op === "M") queue.push("m" + id);
    else if (op === "D" || op === "E") queue.push(() => step(op === "D" ? "F" : "R", id));
    else if (state === "pending") {
      if (op === "A" || op === "B") {
        state = "adopting";
        queue.push(() => {
          log.push("then" + id);
          settle((op === "A" ? "+" : "-") + id);
        });
      } else if (op === "S") settle("-TypeError");
      else if (op === "G") { log.push("get" + id); settle("-" + id); }
      else settle((op === "F" ? "+" : "-") + id);
    }
  }
  [...trace].forEach(step);
  observe("end");
  log.push("sync");
  for (const job of queue) {
    if (typeof job === "string") log.push(job);
    else job();
  }
  return log.join(",");
}

// This function runs unchanged inside each engine, with one promise per trace.
function exercise(trace) {
  const log = [];
  const { promise, resolve, reject } = Promise.withResolvers();
  function observe(id) {
    promise.then(x => log.push(id + "+" + x),
      e => log.push(id + "-" + (e instanceof TypeError ? e.name : e)));
  }
  [...trace].forEach((op, i) => {
    switch (op) {
      case "F": resolve(i); break;
      case "R": reject(i); break;
      case "T": observe(i); break;
      case "M": queueMicrotask(() => log.push("m" + i)); break;
      case "D": queueMicrotask(() => resolve(i)); break;
      case "E": queueMicrotask(() => reject(i)); break;
      case "A": resolve({ then(yes, no) { log.push("then" + i); reject("stale"); yes(i); no(i); } }); break;
      case "B": resolve({ then(yes, no) { log.push("then" + i); resolve("stale"); no(i); yes(i); } }); break;
      case "S": resolve(promise); break;
      case "G": resolve({ get then() { log.push("get" + i); throw i; } }); break;
    }
  });
  observe("end");
  log.push("sync");
  return log;
}

function check(batch, exercise, expected) {
  const source = 'const logs=' + JSON.stringify(batch) + '.map(' + exercise.toString() +
    ');setTimeout(()=>logs.forEach(log=>console.log(log.join(","))),0)';
  const model = batch.map(expected);
  for (const binary of [reference, bbun]) {
    const result = run(binary, "-e", source);
    if (result.exit === 0 && result.output === model.join("\n") + "\n") continue;
    if (batch.length > 1) {
      const mid = Math.floor(batch.length / 2);
      check(batch.slice(0, mid), exercise, expected);
      check(batch.slice(mid), exercise, expected);
      throw Error(binary + " batch-only failure: " + JSON.stringify({ batch, result }));
    }
    throw Error(binary + " mismatch. Replay with bun tests/fuzz/promise-states.mjs " +
      JSON.stringify(batch[0]) + "\nExpected " + model[0] + "\nReceived " + JSON.stringify(result));
  }
}

function* lifecycle() {
  for (let depth = 0; depth <= 4; depth++) yield* traces("", depth);
}

function verify(name, cases, exercise, expected, total) {
  const replay = process.argv[2];
  const batch = [];
  let count = 0;
  for (const trace of cases) {
    if (replay !== undefined && trace !== replay) continue;
    batch.push(trace);
    count++;
    if (batch.length === 64) check(batch.splice(0), exercise, expected);
  }
  if (batch.length) check(batch, exercise, expected);
  if (replay === undefined && count !== total) throw Error(name + " expected " + total + " traces, got " + count);
  if (count) console.log(count + " " + name + " traces matched the model in Bun and bbun");
  return count;
}

if (process.argv.length > 3) throw Error("Expected at most one replay trace");
const single = verify("Promise lifecycle", lifecycle(), exercise, expected, 11111);
const combined = verify("Promise group", groups(), exerciseGroup, expectedGroup, 408);
const chained = verify("Promise chain", chains(), exerciseChain, expectedChain, 1640);
if (!single && !combined && !chained) throw Error("Unknown replay trace");
