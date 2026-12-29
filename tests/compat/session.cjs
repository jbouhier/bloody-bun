const cookie = require("cookie");
const ms = require("ms");
const { theme } = cookie.parse("theme=dark; lang=en");
console.log(cookie.serialize("theme", theme, {
  maxAge: ms("7d") / 1000, path: "/", secure: true, sameSite: "lax"
}));
