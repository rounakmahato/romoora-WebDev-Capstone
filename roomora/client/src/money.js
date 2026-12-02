// Money is integer paise everywhere; these helpers only format and parse.
export function inr(paise) {
  const v = Math.abs(paise);
  const s = (v / 100).toLocaleString("en-IN", { minimumFractionDigits: v % 100 ? 2 : 0, maximumFractionDigits: 2 });
  return `${paise < 0 ? "-" : ""}₹${s}`;
}

/** "123.4" -> 12340. Returns null when the text isn't a valid amount. */
export function toPaise(text) {
  const t = String(text).trim().replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const [r, p = ""] = t.split(".");
  return Number(r) * 100 + Number((p + "00").slice(0, 2));
}

/** Preview of an equal split (the server is the source of truth). Largest remainder, sums exactly. */
export function equalShares(total, n) {
  const base = Math.floor(total / n);
  const extra = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0));
}

export const CATEGORIES = ["Rent", "Electricity", "Groceries", "Internet", "Water", "Food", "Transport", "Maintenance", "Other"];
export const BILL_CATEGORIES = ["Rent", "Electricity", "Internet", "Water", "Maintenance"];

export const fmtDate = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const fmtDateTime = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
export const today = () => new Date().toISOString().slice(0, 10);

export function upiLink(upiId, name, amount, note = "Roomora settlement") {
  const q = new URLSearchParams({ pa: upiId, pn: name, cu: "INR", tn: note });
  if (amount) q.set("am", (amount / 100).toFixed(2));
  return `upi://pay?${q.toString()}`;
}
