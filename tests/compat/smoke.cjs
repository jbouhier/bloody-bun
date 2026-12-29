const { Hono } = require("hono");
const { nanoid } = require("nanoid");
const colors = require("picocolors").createColors(false);
const semver = require("semver");
const { z } = require("zod");

const app = new Hono();
app.get("/hello/:name", c => c.text("hello " + c.req.param("name")));

async function check() {
  const id = z.string().length(21).parse(nanoid());
  if (!/^[A-Za-z0-9_-]+$/.test(id)) throw Error("Invalid Nano ID");
  if (!semver.satisfies("1.2.3", "^1.0.0")) throw Error("Semver range failed");
  const res = await app.request("/hello/JB");
  if (res.status !== 200 || await res.text() !== "hello JB") throw Error("Hono route failed");
  console.log(colors.green("Passed Hono, Nano ID, picocolors, semver and Zod"));
}
check().catch(error => {console.error(error.message);process.exitCode = 1});
