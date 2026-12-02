import { JSDOM } from "jsdom";
import { createServer } from "vite";
import React from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
const API = "http://localhost:4000";
async function call(method, path, body, cookie = "") {
  const r = await fetch(API + path, { method, headers: { "Content-Type": "application/json", cookie }, body: body ? JSON.stringify(body) : undefined });
  const sc = r.headers.get("set-cookie");
  return { data: await r.json(), cookie: sc ? sc.split(";")[0] : cookie };
}
const stamp = Date.now();
const a = await call("POST", "/api/auth/signup", { name: "Aman Test", email: `ui${stamp}@t.dev`, password: "password123" });
const b = await call("POST", "/api/auth/signup", { name: "Riya Test", email: `ui2${stamp}@t.dev`, password: "password123" });
const g = (await call("POST", "/api/groups", { name: "Flat 302" }, a.cookie)).data.group.id;
const code = (await call("GET", `/api/groups/${g}`, null, a.cookie)).data.inviteCode;
await call("POST", "/api/groups/join", { code }, b.cookie);
await call("POST", `/api/groups/${g}/expenses`, { title: "Wi-Fi", amount: 59900, category: "Internet", date: new Date().toISOString().slice(0, 10), paidById: a.data.user.id, participants: [{ userId: a.data.user.id }, { userId: b.data.user.id }] }, a.cookie);
await call("POST", `/api/groups/${g}/settlements`, { toId: a.data.user.id, amount: 10000 }, b.cookie);
await call("POST", `/api/groups/${g}/bills`, { title: "Rent", amount: 1200000, category: "Rent", paidById: a.data.user.id, frequency: "MONTHLY", nextDue: "2026-12-05" }, a.cookie);

const vite = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const { AuthProvider } = await vite.ssrLoadModule("/src/auth.jsx");
const { ToastProvider } = await vite.ssrLoadModule("/src/components/ui.jsx");
const App = (await vite.ssrLoadModule("/src/App.jsx")).default;

const failures = [];
async function visit(route, cookie, expect) {
  const dom = new JSDOM('<div id="root"></div>', { url: "http://localhost:5173/", pretendToBeVisual: true });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, IS_REACT_ACT_ENVIRONMENT: false });
  Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
  const realFetch = fetch;
  globalThis.fetch = (u, o = {}) => realFetch(API + u, { ...o, headers: { ...(o.headers || {}), cookie } });
  const errors = []; const ce = console.error; console.error = (...x) => errors.push(x.join(" ").slice(0, 200));
  const root = createRoot(dom.window.document.getElementById("root"));
  root.render(React.createElement(MemoryRouter, { initialEntries: [route] }, React.createElement(AuthProvider, null, React.createElement(ToastProvider, null, React.createElement(App)))));
  await new Promise((r) => setTimeout(r, 1500));
  const text = dom.window.document.body.textContent;
  const missing = expect.filter((s) => !text.includes(s));
  const failed = missing.length > 0 || errors.length > 0;
  if (failed) failures.push({ route, missing, errors: errors.slice(0, 2) });
  console.log(failed ? "FAIL" : "ok  ", route.replace(g, ":id"), missing.length ? `missing: ${missing}` : "", errors.slice(0, 2).join(" | "));
  root.unmount(); console.error = ce; globalThis.fetch = realFetch;
}
await visit("/dashboard", a.cookie, ["Hi Aman", "Wi-Fi", "₹299.50", "Spending by month", "Recent settlements"]);
await visit("/groups", a.cookie, ["Flat 302", "2 members"]);
await visit(`/groups/${g}`, a.cookie, ["Members (2)", "Riya Test", code]);
await visit(`/groups/${g}/expenses`, a.cookie, ["Wi-Fi", "₹599", "paid by Aman Test"]);
await visit(`/groups/${g}/balances`, a.cookie, ["You are owed ₹299.50", "Who pays whom"]);
await visit(`/groups/${g}/settlements`, a.cookie, ["Did you receive this?", "Waiting for confirmation"]);
await visit(`/groups/${g}/bills`, a.cookie, ["Rent", "₹12,000", "Add to expenses"]);
await visit("/profile", a.cookie, ["UPI ID"]);
await visit("/dashboard", "", ["Welcome back"]);
await visit(`/groups/${g}`, (await call("POST", "/api/auth/signup", { name: "Eve", email: `eve${stamp}@t.dev`, password: "password123" })).cookie, ["Group not found"]);
await vite.close();
if (failures.length) {
  console.error(`\n${failures.length} UI smoke check(s) failed.`);
  process.exitCode = 1;
} else {
  console.log("\\nAll UI smoke checks passed.");
}
