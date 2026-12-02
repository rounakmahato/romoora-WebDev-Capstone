// All money is integer paise. No floating point anywhere in this file.

/** Largest-remainder allocation: splits `total` by integer `weights`; result sums exactly to total. */
export function allocate(total, weights) {
  if (!Number.isInteger(total) || total < 0) throw new Error("Total must be a non-negative integer");
  if (!weights.length || weights.some((w) => !Number.isInteger(w) || w < 0)) throw new Error("Invalid weights");
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) throw new Error("Weights must have a positive sum");
  const base = weights.map((w) => Math.floor((total * w) / sum));
  let left = total - base.reduce((a, b) => a + b, 0);
  const order = weights
    .map((w, i) => ({ i, r: (total * w) % sum }))
    .sort((a, b) => b.r - a.r || a.i - b.i);
  for (let k = 0; left > 0; k = (k + 1) % order.length) {
    if (weights[order[k].i] > 0) { base[order[k].i] += 1; left -= 1; }
  }
  return base;
}

/** participants: [{ userId, value }]. Returns [{ userId, share }] summing to amount. */
export function computeSplit(amount, splitType, participants) {
  if (!participants.length) throw new Error("Select at least one participant");
  const ids = participants.map((p) => p.userId);
  if (new Set(ids).size !== ids.length) throw new Error("Duplicate participant");
  let shares;
  switch (splitType) {
    case "EQUAL": shares = allocate(amount, ids.map(() => 1)); break;
    case "SHARES": shares = allocate(amount, participants.map((p) => p.value)); break;
    case "PERCENT": {
      const bp = participants.map((p) => p.value); // basis points: 33.33% = 3333
      if (bp.reduce((a, b) => a + b, 0) !== 10000) throw new Error("Percentages must add up to 100%");
      shares = allocate(amount, bp); break;
    }
    case "EXACT": {
      shares = participants.map((p) => p.value);
      if (shares.some((s) => !Number.isInteger(s) || s < 0)) throw new Error("Invalid amount");
      if (shares.reduce((a, b) => a + b, 0) !== amount) throw new Error("Amounts must add up to the total");
      break;
    }
    default: throw new Error("Unknown split type");
  }
  return participants.map((p, i) => ({ userId: p.userId, share: shares[i] }));
}

/**
 * net[user] = paid - owed + confirmed payments sent - confirmed payments received.
 * Positive = should receive, negative = owes. Sums to zero across the group.
 */
export function computeNet(expenses, settlements) {
  const net = {};
  const add = (id, v) => { net[id] = (net[id] || 0) + v; };
  for (const e of expenses) {
    if (!e.paidById) continue; // General/shared expense without a single payer
    for (const s of e.splits) {
      if (s.status === "PAID") continue;
      add(e.paidById, s.share);
      add(s.userId, -s.share);
    }
  }
  for (const s of settlements) {
    if (s.status !== "CONFIRMED") continue;
    add(s.fromId, s.amount);
    add(s.toId, -s.amount);
  }
  return net;
}

/** Greedy minimal-transfer suggestions: [{ from, to, amount }]. */
export function suggestTransfers(net) {
  const debtors = [], creditors = [];
  for (const [id, v] of Object.entries(net)) {
    if (v < 0) debtors.push({ id, v: -v });
    else if (v > 0) creditors.push({ id, v });
  }
  debtors.sort((a, b) => b.v - a.v || a.id.localeCompare(b.id));
  creditors.sort((a, b) => b.v - a.v || a.id.localeCompare(b.id));
  const out = [];
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amt = Math.min(debtors[i].v, creditors[j].v);
    out.push({ from: debtors[i].id, to: creditors[j].id, amount: amt });
    debtors[i].v -= amt; creditors[j].v -= amt;
    if (debtors[i].v === 0) i++;
    if (creditors[j].v === 0) j++;
  }
  return out;
}

export function addInterval(date, frequency) {
  const d = new Date(date);
  if (frequency === "WEEKLY") d.setUTCDate(d.getUTCDate() + 7);
  else {
    const months = { MONTHLY: 1, QUARTERLY: 3, YEARLY: 12 }[frequency];
    const day = d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + months);
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    d.setUTCDate(Math.min(day, last));
  }
  return d;
}
