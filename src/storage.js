// Saving the group between visits (localStorage) and sharing it as a link.
// A share link carries the whole group in the URL after the #, so no server
// or account is needed, and the # part is never sent to any web server.

const KEY = "fair-split";

/** Only accept data shaped like a group, so a bad link can't break the app. */
export function clean(data) {
  if (!data || !Array.isArray(data.people) || !Array.isArray(data.expenses)) return null;
  const people = [...new Set(data.people.filter((p) => typeof p === "string" && p.trim()).map((p) => p.trim().slice(0, 24)))];
  const expenses = data.expenses
    .filter((e) => e && typeof e.description === "string" && Number.isInteger(e.amount) && e.amount > 0
      && people.includes(e.paidBy) && Array.isArray(e.splitBetween))
    .map((e) => ({
      description: e.description.slice(0, 40),
      amount: Math.min(e.amount, 100_000_000),
      paidBy: e.paidBy,
      splitBetween: e.splitBetween.filter((p) => people.includes(p)),
    }))
    .filter((e) => e.splitBetween.length > 0);
  return { people, expenses };
}

// Base64 that is safe in a URL and handles any Unicode name (e.g. "Zoë", "राम").
export function encode(state) {
  const bytes = new TextEncoder().encode(JSON.stringify(state));
  let binary = "";
  bytes.forEach((b) => { binary += String.fromCharCode(b); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decode(text) {
  try {
    const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return clean(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}

// Reading localStorage itself can throw (blocked cookies, sandboxed frames).
function browserStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function load(storage = browserStorage()) {
  const fromLink = location.hash.startsWith("#g=") ? decode(location.hash.slice(3)) : null;
  if (fromLink) return fromLink;
  try {
    return clean(JSON.parse(storage.getItem(KEY))) ?? { people: [], expenses: [] };
  } catch {
    return { people: [], expenses: [] };
  }
}

export function save(state, storage = browserStorage()) {
  try {
    storage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Private browsing or storage full: the app still works, it just won't remember.
  }
}

export function shareLink(state, base = location.href) {
  const url = new URL(base);
  url.hash = "g=" + encode(state);
  return url.toString();
}
