import { describe, expect, test } from "bun:test";

describe.each([2, 5])("multiply by %i", (factor: number) => {
  test.each([[0, 0], [1, factor], [2, 2 * factor]])("row %# input %i", (input, output) => {
    expect(input * factor).toBe(output);
    expect(output).toBeGreaterThanOrEqual(0);
  });
});

test.each([{ name: "Ada", id: 7 }, { name: "Grace", id: 8 }])("lookup $name", async user => {
  const result = { values: [user], total: 1 };
  await expect(Promise.resolve(result)).resolves.toMatchObject({ total: 1 });
  expect(result).toHaveProperty("values[0].name", user.name);
  expect(result).toHaveProperty(["values", 0, "id"], user.id);
  expect(result.values).toContainEqual({ id: user.id, name: user.name });
  expect(result).not.toHaveProperty("missing");
  expect({ value: undefined }).toHaveProperty("value", undefined);
});

test("promises", async () => {
  await expect(Promise.resolve(42)).resolves.not.toBe(0);
  await expect(Promise.reject(Error("invalid input"))).rejects.toThrow(/invalid/);
  await expect(Promise.reject("missing")).rejects.toBe("missing");
  expect(0.1 + 0.2).toBeCloseTo(0.3, 8);
  expect(Number("x")).toBeNaN();
});

test.skipIf(true)("ignored", () => { throw Error("unexpected") });
