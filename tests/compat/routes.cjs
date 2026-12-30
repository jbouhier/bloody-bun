const { match } = require("path-to-regexp");
const route = match("/org/:team/tickets/:id", { decode: decodeURIComponent });
for (const url of ["/org/red%20team/tickets/52", "/health", "/org/it/tickets/7"]) {
  const hit = route(url);
  console.log(hit ? hit.params.team + "#" + hit.params.id : "404");
}
