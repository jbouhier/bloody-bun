import { count, bump, add as sum } from './barrel.mjs';
import * as math from './math.mjs';
import increment from './math.mjs';
bump();
increment();
console.log(sum(40,count),math.count,import.meta.main);
