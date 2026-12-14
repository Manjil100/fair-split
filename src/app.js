// UI for Fair Split. All rendering uses textContent (never innerHTML with
// user input), so a name like <img onerror=...> is shown as text, not run.
import { balances, formatMoney, settleUp, toCents } from "./settle.js";
import { load, save, shareLink } from "./storage.js";

const EXAMPLE = {
  people: ["Asha", "Ben", "Chen", "Dev"],
  expenses: [
    { description: "Groceries for the week", amount: 18640, paidBy: "Asha", splitBetween: ["Asha", "Ben", "Chen", "Dev"] },
    { description: "Power bill", amount: 21200, paidBy: "Ben", splitBetween: ["Asha", "Ben", "Chen", "Dev"] },
    { description: "Petrol to Rotorua", amount: 9000, paidBy: "Chen", splitBetween: ["Ben", "Chen", "Dev"] },
    { description: "Pizza night", amount: 5400, paidBy: "Asha", splitBetween: ["Asha", "Chen", "Dev"] },
  ],
};

let state = { people: [], expenses: [] };

const $ = (id) => document.getElementById(id);

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function setState(next) {
  state = next;
  save(state);
  // A link someone opened is now out of date, so drop it from the address bar.
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  render();
}

// ---------- People ----------
$("person-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = $("person-name");
  const name = input.value.trim().replace(/\s+/g, " ");
  if (!name) return;
  if (state.people.some((p) => p.toLowerCase() === name.toLowerCase())) {
    toast(`${name} is already in the group`);
    return;
  }
  setState({ ...state, people: [...state.people, name] });
  input.value = "";
  input.focus();
});

// Ask for a second click instead of confirm(), which some browsers and
// embedded viewers block. Returns true when the action should go ahead.
function confirmed(button, question) {
  if (button.dataset.armed) return true;
  const label = button.textContent;
  button.dataset.armed = "1";
  button.textContent = question;
  button.classList.add("armed");
  setTimeout(() => {
    delete button.dataset.armed;
    button.textContent = label;
    button.classList.remove("armed");
  }, 3000);
  return false;
}

function removePerson(name, button) {
  const used = state.expenses.some((e) => e.paidBy === name || e.splitBetween.includes(name));
  if (used && !confirmed(button, "Remove?")) {
    toast(`Expenses ${name} paid for will go, and their shares move to the rest.`);
    return;
  }
  const expenses = state.expenses
    .filter((e) => e.paidBy !== name)
    .map((e) => ({ ...e, splitBetween: e.splitBetween.filter((p) => p !== name) }))
    .filter((e) => e.splitBetween.length > 0);
  setState({ people: state.people.filter((p) => p !== name), expenses });
}

// ---------- Expenses ----------
$("expense-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const description = $("desc").value.trim();
  const amount = toCents($("amount").value);
  const paidBy = $("paid-by").value;
  const splitBetween = [...document.querySelectorAll("#split-between input:checked")].map((c) => c.value);

  const problem =
    state.people.length === 0 ? "Add some people first." :
    !description ? "Say what the expense was for." :
    amount === null ? "Enter an amount like 45.90" :
    splitBetween.length === 0 ? "Tick at least one person to split between." : "";
  $("form-error").textContent = problem;
  if (problem) return;

  setState({ ...state, expenses: [...state.expenses, { description, amount, paidBy, splitBetween }] });
  $("desc").value = "";
  $("amount").value = "";
  $("desc").focus();
});

function removeExpense(index) {
  setState({ ...state, expenses: state.expenses.filter((_, i) => i !== index) });
}

// ---------- Render ----------
function render() {
  renderPeople();
  renderForm();
  renderExpenses();
  renderBalances();
}

function renderPeople() {
  $("people").replaceChildren(
    ...state.people.map((name) =>
      el("li", {}, name,
        el("button", { type: "button", className: "icon", title: `Remove ${name}`,
                       ariaLabel: `Remove ${name}`, textContent: "×", onclick: (e) => removePerson(name, e.currentTarget) })))
  );
}

function renderForm() {
  const select = $("paid-by");
  const previous = select.value;
  select.replaceChildren(...state.people.map((p) => el("option", { value: p, textContent: p })));
  if (state.people.includes(previous)) select.value = previous;

  const ticked = new Set([...document.querySelectorAll("#split-between input:checked")].map((c) => c.value));
  const firstRender = document.querySelectorAll("#split-between input").length === 0;
  $("split-between").replaceChildren(
    ...state.people.map((p) =>
      el("label", {}, el("input", { type: "checkbox", value: p, checked: firstRender || ticked.has(p) || !knownBefore.has(p) }), p))
  );
  knownBefore = new Set(state.people);
}
let knownBefore = new Set();

function renderExpenses() {
  const total = state.expenses.reduce((sum, e) => sum + e.amount, 0);
  $("total").textContent = state.expenses.length ? `· ${formatMoney(total)} total` : "";
  $("expenses").replaceChildren(
    ...(state.expenses.length
      ? state.expenses.map((e, i) =>
          el("li", {},
            el("div", {}, e.description,
              el("small", { textContent: `${e.paidBy} paid · split ${e.splitBetween.length} ways (${e.splitBetween.join(", ")})` })),
            el("span", { className: "amount", textContent: formatMoney(e.amount) }),
            el("button", { type: "button", className: "icon", title: "Delete expense",
                           ariaLabel: `Delete ${e.description}`, textContent: "×", onclick: () => removeExpense(i) })))
      : [el("li", { className: "muted", textContent: "No expenses yet. Add one above, or load the example." })])
  );
}

function renderBalances() {
  const balance = balances(state.people, state.expenses);
  const biggest = Math.max(1, ...Object.values(balance).map(Math.abs));

  $("balances").replaceChildren(
    ...state.people.map((name) => {
      const cents = balance[name];
      const width = `${(Math.abs(cents) / biggest) * 50}%`;
      return el("li", {},
        el("span", { textContent: name }),
        el("div", { className: "bar-track", title: cents >= 0 ? "is owed" : "owes" },
          el("div", { className: `bar ${cents >= 0 ? "owed" : "owes"}`, style: `width:${width}` })),
        el("span", {
          className: cents >= 0 ? "owed-text" : "owes-text",
          textContent: cents === 0 ? "even" : `${cents > 0 ? "+" : "−"}${formatMoney(Math.abs(cents))}`,
        }));
    })
  );

  const payments = settleUp(balance);
  $("payments").replaceChildren(
    ...(payments.length
      ? payments.map((p) => el("li", {}, `${p.from} pays ${p.to} `, el("strong", { textContent: formatMoney(p.amount) })))
      : [el("li", { className: "empty", textContent: state.expenses.length ? "Everyone is even. Nothing to pay." : "Payments will show here." })])
  );
}

// ---------- Toolbar ----------
function toast(message) {
  const t = $("toast");
  t.textContent = message;
  t.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove("show"), 2200);
}

$("example").addEventListener("click", () => {
  knownBefore = new Set();
  $("split-between").replaceChildren();
  setState(structuredClone(EXAMPLE));
});

$("share").addEventListener("click", async () => {
  if (!state.people.length) return toast("Add some people first");
  const link = shareLink(state);
  try {
    await navigator.clipboard.writeText(link);
    toast("Link copied. Anyone with it sees this group.");
  } catch {
    toast("Couldn't copy here. Try again from a normal browser tab.");
  }
});

$("reset").addEventListener("click", (event) => {
  if (state.expenses.length && !confirmed(event.currentTarget, "Click again to clear")) return;
  setState({ people: [], expenses: [] });
});

state = load();
render();
