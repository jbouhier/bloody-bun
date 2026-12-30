const natural = require("natural-compare");
const bins = {};
for (const [sku, change] of [["A10", 8], ["A2", 5], ["A10", -2], ["A1", 3]]) {
  bins[sku] = (bins[sku] || 0) + change;
}
for (const sku of Object.keys(bins).sort(natural)) console.log(sku, bins[sku]);
