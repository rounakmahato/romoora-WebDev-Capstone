import test from "node:test";
import assert from "node:assert/strict";
import { allocate, computeSplit, computeNet, suggestTransfers, addInterval } from "../src/lib/money.js";

const sum = (a) => a.reduce((x, y) => x + y, 0);

test("equal split of 100 rupees among 3 sums exactly", () => {
  const r = allocate(10000, [1, 1, 1]);
  assert.deepEqual(r, [3334, 3333, 3333]);
});

test("shares always sum to total (randomised)", () => {
  for (let n = 0; n < 500; n++) {
    const total = Math.floor(Math.random() * 1_000_000) + 1;
    const w = Array.from({ length: 1 + (n % 7) }, () => Math.floor(Math.random() * 5) + 1);
    assert.equal(sum(allocate(total, w)), total);
  }
});

test("exact and percent validation", () => {
  assert.throws(() => computeSplit(1000, "EXACT", [{ userId: "a", value: 500 }, { userId: "b", value: 400 }]));
  assert.throws(() => computeSplit(1000, "PERCENT", [{ userId: "a", value: 5000 }, { userId: "b", value: 4000 }]));
  const r = computeSplit(1000, "PERCENT", [{ userId: "a", value: 7000 }, { userId: "b", value: 3000 }]);
  assert.deepEqual(r.map((x) => x.share), [700, 300]);
});

test("spec example: A pays 900 for three -> A +600, B -300, C -300", () => {
  const splits = computeSplit(90000, "EQUAL", [{ userId: "A" }, { userId: "B" }, { userId: "C" }]);
  const net = computeNet([{ paidById: "A", amount: 90000, splits }], []);
  assert.deepEqual(net, { A: 60000, B: -30000, C: -30000 });
});

test("net balances always sum to zero and transfers clear everything", () => {
  const users = ["a", "b", "c", "d"];
  const expenses = [];
  for (let k = 0; k < 40; k++) {
    const amount = Math.floor(Math.random() * 500000) + 1;
    const parts = users.filter(() => Math.random() > 0.3);
    if (!parts.length) continue;
    expenses.push({ paidById: users[k % 4], amount, splits: computeSplit(amount, "EQUAL", parts.map((u) => ({ userId: u }))) });
  }
  const net = computeNet(expenses, []);
  assert.equal(sum(Object.values(net)), 0);
  const cleared = { ...net };
  for (const t of suggestTransfers(net)) { cleared[t.from] += t.amount; cleared[t.to] -= t.amount; }
  assert.ok(Object.values(cleared).every((v) => v === 0));
});

test("only CONFIRMED settlements change balances; partial payments work", () => {
  const splits = computeSplit(30000, "EQUAL", [{ userId: "A" }, { userId: "B" }]);
  const exp = [{ paidById: "A", amount: 30000, splits }];
  const base = computeNet(exp, []);
  assert.equal(base.B, -15000);
  const reported = computeNet(exp, [{ fromId: "B", toId: "A", amount: 5000, status: "REPORTED" }]);
  assert.equal(reported.B, -15000);
  const confirmed = computeNet(exp, [{ fromId: "B", toId: "A", amount: 5000, status: "CONFIRMED" }]);
  assert.equal(confirmed.B, -10000);
  assert.equal(confirmed.A, 10000);
});

test("A owes B, B owes C collapses to one payment A->C", () => {
  const t = suggestTransfers({ A: -500, B: 0, C: 500 });
  assert.deepEqual(t, [{ from: "A", to: "C", amount: 500 }]);
});

test("month-end recurring dates clamp", () => {
  assert.equal(addInterval(new Date("2026-01-31T00:00:00Z"), "MONTHLY").toISOString().slice(0, 10), "2026-02-28");
  assert.equal(addInterval(new Date("2026-01-01T00:00:00Z"), "WEEKLY").toISOString().slice(0, 10), "2026-01-08");
});
