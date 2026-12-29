const { escape } = require("html-escaper");
const clsx = require("clsx");
for (const [title, count] of [["A & B", 2], ["<draft>", 0]]) {
  const classes = clsx("item", { empty: count === 0 });
  console.log('<li class="' + classes + '">' + escape(title) + ' (' + count + ')</li>');
}
