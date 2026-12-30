const semver = require("semver");
const versions = ["1.9.2", "2.0.0-beta.1", "1.10.0", "2.0.3"];
for (const range of ["^1.0.0", "~2.0.0", ">=3"]) {
  console.log(range, semver.maxSatisfying(versions, range) || "unavailable");
}
