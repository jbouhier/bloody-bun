const validator = require("validator");
const contacts = new Set();
for (const input of [" Ada@EXAMPLE.com ", "bad@", "ada@example.com", "bob@example.org"]) {
  const email = input.trim().toLowerCase();
  if (validator.isEmail(email)) contacts.add(email);
}
console.log(JSON.stringify(Array.from(contacts)));
