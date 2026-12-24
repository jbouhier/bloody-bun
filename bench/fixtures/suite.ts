import { test, expect } from "bun:test";
import { pick } from "./typed";
test("typed lookup", () => {
  const id: number = 42;
  expect(pick([{id}], id)?.id).toBe(id);
});
