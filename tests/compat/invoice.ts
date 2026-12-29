import { z } from "zod";
const item = z.object({ price: z.number(), count: z.number() });
function total(lines: Array<{price:number, count:number}>): number {
  return lines.reduce((sum, line) => sum + line.price * line.count, 0);
}
console.log(total(item.array().parse([{price: 125, count: 3}, {price: 99, count: 2}])));
