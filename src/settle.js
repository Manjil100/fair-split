// Core maths for splitting costs. No DOM here, so it can be unit tested in Node.
// All money is handled in whole cents to avoid floating point errors
// (0.1 + 0.2 !== 0.3 in JavaScript).

/** "12.50" -> 1250. Returns null for anything that isn't a positive amount. */
export function toCents(value) {
  const text = String(value).trim().replace(/^\$/, "");
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [dollars, cents = ""] = text.split(".");
  const total = Number(dollars) * 100 + Number(cents.padEnd(2, "0"));
  return total > 0 ? total : null;
}

/**
 * Split `amount` cents between `count` people as evenly as possible.
 * $10.00 between 3 -> [334, 333, 333]: the leftover cents go to the first people,
 * so the shares always add up to exactly the amount.
 */
export function splitEvenly(amount, count) {
  if (count <= 0) return [];
  const base = Math.floor(amount / count);
  const remainder = amount - base * count;
  return Array.from({ length: count }, (_, i) => base + (i < remainder ? 1 : 0));
}

/**
 * Net balance for each person: positive = they are owed money,
 * negative = they owe money. The balances always add up to 0.
 *
 * expense = { description, amount (cents), paidBy: name, splitBetween: [names] }
 */
export function balances(people, expenses) {
  const balance = Object.fromEntries(people.map((p) => [p, 0]));
  for (const expense of expenses) {
    const sharers = expense.splitBetween.filter((p) => p in balance);
    if (!(expense.paidBy in balance) || sharers.length === 0) continue;
    balance[expense.paidBy] += expense.amount;
    splitEvenly(expense.amount, sharers.length).forEach((share, i) => {
      balance[sharers[i]] -= share;
    });
  }
  return balance;
}

/**
 * Turn balances into a short list of payments that settles everyone.
 *
 * Greedy approach: repeatedly match the person who owes the most with the
 * person who is owed the most, and pay the smaller of the two amounts.
 * Each payment clears at least one person, so with n people there are at
 * most n - 1 payments, instead of everyone paying everyone back.
 */
export function settleUp(balance) {
  const owed = []; // [name, cents] people who should receive money
  const owing = []; // [name, cents] people who should pay
  for (const [name, cents] of Object.entries(balance)) {
    if (cents > 0) owed.push([name, cents]);
    if (cents < 0) owing.push([name, -cents]);
  }
  const biggestFirst = (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]);

  const payments = [];
  while (owed.length && owing.length) {
    owed.sort(biggestFirst);
    owing.sort(biggestFirst);
    const [to, credit] = owed[0];
    const [from, debt] = owing[0];
    const amount = Math.min(credit, debt);
    payments.push({ from, to, amount });
    owed[0][1] -= amount;
    owing[0][1] -= amount;
    if (owed[0][1] === 0) owed.shift();
    if (owing[0][1] === 0) owing.shift();
  }
  return payments;
}

/** 1250 -> "$12.50" in New Zealand dollars by default. */
export function formatMoney(cents, currency = "NZD", locale = "en-NZ") {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(cents / 100);
}
