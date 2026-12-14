# Fair Split

A small web app for splitting shared costs between flatmates, friends on a
road trip or anyone who keeps saying "I'll pay you back later". Add who paid
for what, and Fair Split works out the **fewest payments** that make
everyone even.

No sign-up, no server, no build step: plain HTML, CSS and JavaScript.

<img src="docs/phone.png" alt="Fair Split on a phone in dark mode, with four people added and the expense form" width="300">

## Features

- Add people and expenses, choosing who each cost is split between
- Live balances showing who is owed and who owes, as a bar chart
- **Settle up:** the shortest list of "X pays Y $Z" payments
- Remembers your group in the browser between visits
- **Share link:** copies a link with the whole group in it, so flatmates
  can open the same numbers (nothing is uploaded anywhere)
- Works on phones, follows the system light or dark theme
- NZ dollar formatting

## Example

The built-in example (press **Load example**) has four flatmates:

| Expense | Paid by | Split between | Amount |
| --- | --- | --- | --- |
| Groceries for the week | Asha | everyone | $186.40 |
| Power bill | Ben | everyone | $212.00 |
| Petrol to Rotorua | Chen | Ben, Chen, Dev | $90.00 |
| Pizza night | Asha | Asha, Chen, Dev | $54.00 |

Fair Split settles it in three payments:

```text
Dev pays Asha $122.80
Chen pays Ben $57.60
Dev pays Ben $24.80
```

## Run it

The app uses JavaScript modules, which browsers only load from a web
server, not by double-clicking the file:

```bash
git clone <this repo>
cd fair-split
python3 -m http.server 8000     # or: npm start
```

Then open http://localhost:8000.

## How the settle-up works

All money is kept in **whole cents** (`$12.50` is `1250`), because
JavaScript decimals drift: `0.1 + 0.2` is `0.30000000000000004`.

1. **Shares.** Each expense is split evenly. Leftover cents go to the first
   people, so `$10.00` between three is `3.34 + 3.33 + 3.33` and the shares
   always add up to exactly the amount.
2. **Balances.** The payer gets `+amount`, each sharer gets `-share`. The
   balances always add up to zero.
3. **Payments.** Greedy matching: take the person who owes the most and the
   person who is owed the most, and have one pay the other the smaller of
   the two amounts. That clears at least one person each time, so a group of
   `n` people needs at most `n - 1` payments, instead of everyone paying
   everyone back.

Finding the true minimum number of payments is an NP-hard problem, but the
greedy method is what most splitting apps use because it is fast and close
to optimal in practice.

## Security notes

- Everything typed in is shown with `textContent`, never `innerHTML`, so a
  name like `<img onerror=...>` appears as text instead of running.
- Share links keep the group after the `#` in the URL. Browsers never send
  that part to a web server.
- Data from a share link or from storage is checked and cleaned before the
  app uses it, so a broken or edited link can't crash the page.

## Tests

```bash
npm test
```

Runs the unit tests for the money maths and the share links with Node's
built-in test runner (Node 20 or newer). No packages to install.

## Project layout

```text
index.html        page structure
style.css         layout, light and dark theme
src/settle.js     money maths: cents, even splits, balances, settle-up
src/storage.js    saving in the browser and share links
src/app.js        the user interface
tests/            unit tests
```

## License

MIT
