const dayjs = require("dayjs");
const start = dayjs("2024-01-31");
for (const month of [1, 2, 13]) {
  const due = start.add(month, "month");
  console.log(due.format("YYYY-MM-DD"), due.subtract(3, "day").format("YYYY-MM-DD"));
}
