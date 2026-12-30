const flags = require("mri")(process.argv.slice(2));
const env = require("dotenv").parse("PORT=4000\nHOST=localhost");
const port = flags.port || Number(env.PORT);
console.log(flags._[0], env.HOST + ":" + port, flags.verbose ? "verbose" : "quiet");
