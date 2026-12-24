import React from "./factory.js";
import { Label } from "./view";
type User = { name: string };
const user: User = { name: "Ada" };
const attrs = { title: "hello" };
const UI = { Label };
const root = (
  <>
    <section {...attrs} hidden title="A &gt; B" data-num={2 as number}>
      <UI.Label name={user.name} />
      {/* Omit comments */}
      {user.name && <b>{user.name}</b>}
    </section>
  </>
);
console.log(JSON.stringify(root));
