import { pick, type Row } from "./typed";
import type { Id } from "./typed";
const rows: Row[] = [{id: 42, label: "blood"}] satisfies Row[];
const id = 42 as Id;
const row = pick<Row>(rows, id)!;
console.log(row.id, row.label);
