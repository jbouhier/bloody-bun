const distance = require("fast-levenshtein").get;
const cities = ["Berlin", "Paris", "London"];
for (const q of ["Pari", "Londn", "Berlyn"]) {
  console.log(q, cities.slice().sort((a, b) => distance(q, a) - distance(q, b))[0]);
}
