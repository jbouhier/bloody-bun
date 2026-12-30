// Each letter represents one input. Lowercase inputs settle before subscription.
// Uppercase inputs settle afterwards in the specified order. P stays pending.
export function* groups() {
  yield "empty";
  for (const a of "frFRP") {
    yield a + "-0-" + ("FR".includes(a) ? "0" : "");
    for (const b of "frFRP") for (const c of "frFRP") {
      const states = a + b + c;
      const seen = new Set();
      for (const order of ["012", "021", "102", "120", "201", "210"]) {
        const late = [...order].filter(i => "FR".includes(states[i])).join("");
        if (seen.has(late)) continue;
        seen.add(late);
        for (const inputs of ["012", "2021"]) yield states + "-" + inputs + "-" + late;
      }
    }
  }
}

export function expectedGroup(trace) {
  const [states, inputs, order] = trace === "empty" ? ["", "", ""] : trace.split("-");
  const ids = [...inputs];
  const early = ids.filter(i => "fr".includes(states[i]));
  const events = early.concat([...order]);
  const ok = i => "fF".includes(states[i]);
  const first = events[0];
  const win = events.find(ok);
  const loss = events.find(i => !ok(i));
  const complete = !states.includes("P");
  const result = [];
  result[0] = loss !== undefined ? "-" + loss : complete ? "+" + JSON.stringify(ids) : "?";
  result[1] = win !== undefined ? "+" + JSON.stringify(win) :
    complete ? "-AggregateError" + JSON.stringify(ids) : "?";
  result[2] = first === undefined ? "?" : ok(first) ? "+" + JSON.stringify(first) : "-" + first;
  result[3] = complete ? "+" + JSON.stringify(ids.map(i => ok(i) ?
    { status: "fulfilled", value: i } : { status: "rejected", reason: i })) : "?";
  return result.join(",");
}

export function exerciseGroup(trace) {
  const [states, inputs, order] = trace === "empty" ? ["", "", ""] : trace.split("-");
  const slots = [...states].map(() => Promise.withResolvers());
  function settle(i) {
    if ("fF".includes(states[i])) slots[i].resolve(i);
    if ("rR".includes(states[i])) slots[i].reject(i);
  }
  slots.forEach((_, i) => { if ("fr".includes(states[i])) settle(String(i)); });
  const values = [...inputs].map(i => slots[i].promise);
  const log = ["?", "?", "?", "?"];
  ["all", "any", "race", "allSettled"].forEach((method, i) => {
    Promise[method](values).then(
      value => { log[i] = "+" + JSON.stringify(value); },
      e => { log[i] = "-" + (method === "any" ? e.name + JSON.stringify(e.errors) : e); });
  });
  for (const i of order) settle(i);
  return log;
}
