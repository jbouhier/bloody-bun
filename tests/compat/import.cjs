const csv = require("papaparse");
const slugify = require("slugify");
const rows = csv.parse('name,qty\n"Bag, Red",2\nCap,0\nCap,4', { header: true });
if (rows.errors.length) throw Error("Invalid inventory");
console.log(JSON.stringify(rows.data.filter(row => Number(row.qty) > 0)
  .map(row => [slugify(row.name, { lower: true, strict: true }), Number(row.qty)])));
