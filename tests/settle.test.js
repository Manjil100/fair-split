import { test } from "node:test";
import assert from "node:assert/strict";
import { balances, formatMoney, settleUp, splitEvenly, toCents } from "../src/settle.js";

test("toCents parses dollar amounts", () => {
  assert.equal(toCents("12.5"), 1250);
  assert.equal(toCents("$7"), 700);
  assert.equal(toCents("0.05"), 5);
  assert.equal(toCents("0"), null);
  assert.equal(toCents("-3"), null);
  assert.equal(toCents("1.234"), null);
  assert.equal(toCents("abc"), null);
});

test("splitEvenly never loses or invents a cent", () => {
  assert.deepEqual(splitEvenly(1000, 3), [334, 333, 333]);
  for (const [amount, n] of [[1, 3], [999, 7], [12345, 4]]) {
    const shares = splitEvenly(amount, n);
    assert.equal(shares.reduce((a, b) => a + b, 0), amount);
    assert.ok(Math.max(...shares) - Math.min(...shares) <= 1);
  }
});

test("balances add up to zero", () => {
  const people = ["Asha", "Ben", "Chen"];
  const b = balances(people, [
    { description: "Groceries", amount: 9000, paidBy: "Asha", splitBetween: people },
    { description: "Petrol", amount: 4000, paidBy: "Ben", splitBetween: ["Ben", "Chen"] },
  ]);
  assert.deepEqual(b, { Asha: 6000, Ben: -1000, Chen: -5000 });
  assert.equal(Object.values(b).reduce((a, c) => a + c, 0), 0);
});

test("expenses naming removed people are ignored safely", () => {
  const b = balances(["Asha"], [
    { description: "x", amount: 500, paidBy: "Ghost", splitBetween: ["Asha"] },
  ]);
  assert.deepEqual(b, { Asha: 0 });
});

test("settleUp clears every balance in at most n - 1 payments", () => {
  const balance = { Asha: 6000, Ben: -1000, Chen: -5000, Dev: 2500, Ema: -2500 };
  const payments = settleUp(balance);
  assert.ok(payments.length <= Object.keys(balance).length - 1);

  const after = { ...balance };
  for (const { from, to, amount } of payments) {
    assert.ok(amount > 0);
    after[from] += amount;
    after[to] -= amount;
  }
  assert.ok(Object.values(after).every((v) => v === 0));
});

test("settleUp with nothing owed makes no payments", () => {
  assert.deepEqual(settleUp({ Asha: 0, Ben: 0 }), []);
});

test("formatMoney shows NZ dollars", () => {
  assert.equal(formatMoney(123456), "$1,234.56");
});
