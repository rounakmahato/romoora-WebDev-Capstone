// End-to-end API check against a RUNNING server + database:  npm run test:flow
import assert from "node:assert/strict";
const BASE = process.env.API || "http://localhost:4000/api";

function client() {
  let cookie = "";
  return async (method, path, body) => {
    const res = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", cookie }, body: body ? JSON.stringify(body) : undefined });
    const sc = res.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
    return { status: res.status, data: await res.json().catch(() => ({})) };
  };
}
const ok = (r, s = 200) => { assert.equal(r.status, s, JSON.stringify(r.data)); return r.data; };
const stamp = Date.now();

const a = client(), b = client(), c = client();
console.log("1. Register users");
const ua = ok(await a("POST", "/auth/signup", { name: "Aman", email: `aman${stamp}@t.dev`, password: "password123" }), 201).user;
const ub = ok(await b("POST", "/auth/signup", { name: "Riya", email: `riya${stamp}@t.dev`, password: "password123" }), 201).user;
const uc = ok(await c("POST", "/auth/signup", { name: "Rahul", email: `rahul${stamp}@t.dev`, password: "password123" }), 201).user;
assert.equal((await a("POST", "/auth/signup", { name: "Dup", email: `aman${stamp}@t.dev`, password: "password123" })).status, 409);
assert.equal((await client()("GET", "/groups")).status, 401, "protected routes need login");
ok(await a("PATCH", "/auth/me", { upiId: "aman@okbank" }));

console.log("2. Create group + join by code");
const g = ok(await a("POST", "/groups", { name: "Flat 302", type: "FLAT" }), 201).group.id;
const code = ok(await a("GET", `/groups/${g}`)).inviteCode;
ok(await b("POST", "/groups/join", { code }));
ok(await c("POST", "/groups/join", { code: code.toLowerCase() }));
assert.equal(ok(await a("GET", `/groups/${g}`)).members.length, 3);

console.log("3. Authorization: outsider cannot see the group");
const d = client(); ok(await d("POST", "/auth/signup", { name: "Eve", email: `eve${stamp}@t.dev`, password: "password123" }), 201);
for (const p of ["", "/expenses", "/summary", "/settlements", "/bills"]) assert.equal((await d("GET", `/groups/${g}${p}`)).status, 404, p);

console.log("4. Add ₹900 expense paid by Aman, equal split among 3");
const all = [ua, ub, uc].map((u) => ({ userId: u.id }));
const e1 = ok(await a("POST", `/groups/${g}/expenses`, { title: "Electricity", amount: 90000, category: "Electricity", date: "2026-11-20", paidById: ua.id, splitType: "EQUAL", participants: all }), 201).expense;
assert.deepEqual(e1.splits.map((s) => s.share), [30000, 30000, 30000]);
const odd = ok(await b("POST", `/groups/${g}/expenses`, { title: "Snacks", amount: 10000, category: "Food", date: "2026-11-21", paidById: ub.id, splitType: "EQUAL", participants: all }), 201).expense;
assert.equal(odd.splits.reduce((s, x) => s + x.share, 0), 10000);
assert.equal((await a("PUT", `/groups/${g}/expenses/${odd.id}`, { title: "x", amount: 100, category: "Food", date: "2026-11-21", paidById: ub.id, participants: all })).status, 200, "owner may edit");
assert.equal((await c("DELETE", `/groups/${g}/expenses/${e1.id}`)).status, 403, "non-creator member cannot delete");
ok(await a("DELETE", `/groups/${g}/expenses/${odd.id}`));

console.log("5. Balances");
let s = ok(await a("GET", `/groups/${g}/summary`));
assert.equal(s.myNet, 60000); assert.equal(s.owedToMe, 60000);
assert.equal(s.balances.reduce((x, y) => x + y.net, 0), 0);
assert.equal(s.transfers.length, 2);
const sb = ok(await b("GET", `/groups/${g}/summary`)); assert.equal(sb.iOwe, 30000);

console.log("6. Riya reports a partial ₹100 payment; it must NOT change balances until Aman confirms");
const st = ok(await b("POST", `/groups/${g}/settlements`, { toId: ua.id, amount: 10000, method: "UPI" }), 201).settlement;
assert.equal(ok(await b("GET", `/groups/${g}/summary`)).iOwe, 30000);
assert.equal((await b("POST", `/groups/${g}/settlements/${st.id}/confirm`)).status, 403, "payer cannot self-confirm");

console.log("7. Aman confirms -> balances update; double confirm is rejected");
ok(await a("POST", `/groups/${g}/settlements/${st.id}/confirm`));
assert.equal((await a("POST", `/groups/${g}/settlements/${st.id}/confirm`)).status, 409);
assert.equal(ok(await b("GET", `/groups/${g}/summary`)).iOwe, 20000);
assert.equal(ok(await a("GET", `/groups/${g}/summary`)).owedToMe, 50000);
const rej = ok(await c("POST", `/groups/${g}/settlements`, { toId: ua.id, amount: 5000 }), 201).settlement;
ok(await a("POST", `/groups/${g}/settlements/${rej.id}/reject`));
assert.equal(ok(await c("GET", `/groups/${g}/summary`)).iOwe, 30000, "rejected payments change nothing");

console.log("8. Recurring bill: manual generate, no duplicates");
const bill = ok(await a("POST", `/groups/${g}/bills`, { title: "Wi-Fi", amount: 59900, category: "Internet", paidById: ua.id, frequency: "MONTHLY", nextDue: "2026-12-05" }), 201).bill;
const [g1, g2] = await Promise.all([a("POST", `/groups/${g}/bills/${bill.id}/generate`), a("POST", `/groups/${g}/bills/${bill.id}/generate`)]);
assert.deepEqual([g1.status, g2.status].sort(), [201, 409], "concurrent generate creates exactly one expense");
assert.equal(ok(await a("GET", `/groups/${g}/bills`)).bills[0].nextDue, "2027-01-05");
s = ok(await a("GET", `/groups/${g}/summary`));
assert.equal(s.balances.reduce((x, y) => x + y.net, 0), 0, "money is never created or destroyed");

console.log("9. Leaving requires being settled up; history is kept");
assert.equal((await c("DELETE", `/groups/${g}/members/${uc.id}`)).status, 400);
ok(await a("POST", "/auth/logout"));
assert.equal((await a("GET", "/auth/me")).status, 401);
console.log("\nALL FLOW CHECKS PASSED");
