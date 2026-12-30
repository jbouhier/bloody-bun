const slugify = require("slugify");
const seen = new Map();
for (const title of ["Café Menu", "New Releases", "Cafe Menu", "Café Menu"]) {
  const slug = slugify(title, { lower: true });
  const count = (seen.get(slug) || 0) + 1;
  seen.set(slug, count);
  console.log(count === 1 ? slug : slug + "-" + count);
}
