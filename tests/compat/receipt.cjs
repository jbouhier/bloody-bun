const Big = require("big.js");
const lines = [["2.45", 2], ["12.15", 3], ["-1.50", 1]];
const net = lines.reduce((sum, [price, n]) => sum.plus(new Big(price).times(n)), new Big(0));
const tax = net.times("0.075").round(2);
console.log(net.toFixed(2), tax.toFixed(2), net.plus(tax).toFixed(2));
