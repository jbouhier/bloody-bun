const Decimal = require("decimal.js");
const subtotal = new Decimal("19.95").times(3).plus("1.10");
const discounted = subtotal.times("0.9").toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
console.log(discounted.toFixed(2), discounted.times("1.2").toFixed(2));
