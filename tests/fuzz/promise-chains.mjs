// Start fulfilled or rejected. Enumerate all chains of up to three handlers.
export function* chains(prefix = "") {
  if (prefix) yield prefix;
  if (prefix.length === 4) return;
  for (const op of prefix ? "txcypqfgr" : "+-") yield* chains(prefix + op);
}

export function expectedChain(trace) {
  const log = [];
  let sign = trace[0], value = "0";
  for (let i = 1; i < trace.length; i++) {
    const op = trace[i];
    if (("tx".includes(op) && sign === "-") || ("cy".includes(op) && sign === "+")) continue;
    log.push(op + ("fgr".includes(op) ? "" : value));
    if (op === "f") continue;
    sign = "xyqgr".includes(op) ? "-" : "+";
    value = String(i);
  }
  log.push(sign + value);
  return log.join(",");
}

export function exerciseChain(trace) {
  const log = [];
  let p = trace[0] === "+" ? Promise.resolve("0") : Promise.reject("0");
  [...trace.slice(1)].forEach((op, index) => {
    const next = String(index + 1);
    function handler(...args) {
      log.push(op + args.join(""));
      if ("xyg".includes(op)) throw next;
      if ("qr".includes(op)) return Promise.reject(next);
      if ("pf".includes(op)) return Promise.resolve(next);
      return next;
    }
    if ("tx".includes(op)) p = p.then(handler);
    else if ("cy".includes(op)) p = p.catch(handler);
    else if ("fgr".includes(op)) p = p.finally(handler);
    else p = p.then(handler, handler);
  });
  p.then(x => log.push("+" + x), e => log.push("-" + e));
  return log;
}
