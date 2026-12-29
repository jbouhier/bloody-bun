// Reuse a destination while editing slugs, including blank and reserved characters.
const url = new URL("https://shop.example/old");
const links = [];
for (const path of [" ", "sale ", "/a b", "a?#", "%20", ""]) {
  url.pathname = path;
  links.push(url.href);
}
url.search = "?src=sale";
url.hash = "top";
url.pathname = " ";
links.push(url.href);
console.log(JSON.stringify(links));
