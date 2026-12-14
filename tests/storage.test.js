import { test } from "node:test";
import assert from "node:assert/strict";
import { clean, decode, encode } from "../src/storage.js";

const group = {
  people: ["Asha", "Zoë", "राम"],
  expenses: [{ description: "Dinner", amount: 4500, paidBy: "Zoë", splitBetween: ["Asha", "Zoë", "राम"] }],
};

test("share link round trip keeps Unicode names", () => {
  const text = encode(group);
  assert.match(text, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(decode(text), group);
});

test("broken links are rejected, not crashed on", () => {
  assert.equal(decode("not-base64!!"), null);
  assert.equal(decode(encode({ hello: "world" })), null);
});

test("clean drops bad expenses and unknown people", () => {
  const result = clean({
    people: ["Asha", "Asha", " Ben "],
    expenses: [
      { description: "ok", amount: 100, paidBy: "Asha", splitBetween: ["Ben", "Ghost"] },
      { description: "bad amount", amount: -5, paidBy: "Asha", splitBetween: ["Ben"] },
      { description: "unknown payer", amount: 100, paidBy: "Ghost", splitBetween: ["Ben"] },
      { description: 42, amount: 100, paidBy: "Asha", splitBetween: ["Ben"] },
    ],
  });
  assert.deepEqual(result, {
    people: ["Asha", "Ben"],
    expenses: [{ description: "ok", amount: 100, paidBy: "Asha", splitBetween: ["Ben"] }],
  });
});
