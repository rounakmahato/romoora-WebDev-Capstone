import { useEffect, useState } from "react";
import { api } from "../api";
import { useAuth } from "../auth";
import { CATEGORIES, equalShares, inr, toPaise, today } from "../money";
import { Alert, Button, Field, Loading, Modal, inputCls, useToast } from "./ui";

/** Add or edit an expense, split equally among the selected members. */
export default function ExpenseForm({ groupId, expense, onClose, onSaved }) {
  const { user } = useAuth();
  const toast = useToast();
  const [members, setMembers] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [f, setF] = useState({
    title: expense?.title ?? "", amount: expense ? String(expense.amount / 100) : "", category: expense?.category ?? "Groceries",
    date: expense?.date ?? today(), paidById: expense ? (expense.paidById ?? "") : user.id,
  });
  const [picked, setPicked] = useState(null);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get(`/groups/${groupId}`).then((d) => {
      setMembers(d.members);
      setPicked(new Set(expense ? expense.splits.map((s) => s.userId) : d.members.map((m) => m.userId)));
    }).catch((e) => setLoadError(e.message));
  }, [groupId, expense]);

  const paise = toPaise(f.amount);
  const chosen = members?.filter((m) => picked?.has(m.userId)) ?? [];
  const shares = paise && chosen.length ? equalShares(paise, chosen.length) : [];

  const submit = async (e) => {
    e.preventDefault(); setError("");
    if (!paise || paise <= 0) return setError("Enter an amount greater than zero, like 450 or 450.50.");
    if (!chosen.length) return setError("Select at least one person to split with.");
    setBusy(true);
    try {
      const body = { title: f.title, amount: paise, category: f.category, date: f.date, paidById: f.paidById || null, splitType: "EQUAL", participants: chosen.map((m) => ({ userId: m.userId, value: 1 })) };
      if (expense) await api.put(`/groups/${groupId}/expenses/${expense.id}`, body); else await api.post(`/groups/${groupId}/expenses`, body);
      toast(expense ? "Expense updated" : "Expense added");
      onSaved?.(); onClose();
    } catch (err) { setError(err.message); setBusy(false); }
  };

  return (
    <Modal title={expense ? "Edit expense" : "Add an expense"} onClose={onClose} wide>
      {loadError ? <Alert>{loadError}</Alert> : !members ? <Loading rows={2} /> : (
        <form className="space-y-4" onSubmit={submit}>
          {error && <Alert>{error}</Alert>}
          <Field label="What was it for?"><input className={inputCls} required maxLength={80} placeholder="Electricity bill" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount (₹)"><input className={inputCls} inputMode="decimal" required placeholder="900" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
            <Field label="Date"><input className={inputCls} type="date" required value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
            <Field label="Category"><select className={inputCls} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Paid by"><select className={inputCls} value={f.paidById} onChange={(e) => setF({ ...f, paidById: e.target.value })}><option value="">General (No single payer)</option>{members.map((m) => <option key={m.userId} value={m.userId}>{m.userId === user.id ? `${m.name} (you)` : m.name}</option>)}</select></Field>
          </div>
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold">Split equally between</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {members.map((m) => {
                const on = picked.has(m.userId); const idx = chosen.findIndex((c) => c.userId === m.userId);
                return (
                  <label key={m.userId} className={`flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm ${on ? "border-brand-600 bg-brand-50" : "border-line bg-white"}`}>
                    <span className="flex items-center gap-2.5">
                      <input type="checkbox" className="size-4 accent-[#0b6b62]" checked={on} onChange={() => setPicked((s) => { const n = new Set(s); n.has(m.userId) ? n.delete(m.userId) : n.add(m.userId); return n; })} />
                      {m.name}
                    </span>
                    <span className="font-semibold text-muted">{on && shares[idx] !== undefined ? inr(shares[idx]) : ""}</span>
                  </label>
                );
              })}
            </div>
            {paise > 0 && chosen.length > 0 && <p className="mt-2 text-xs text-muted">Shares add up to exactly {inr(paise)}. Any leftover paise go to the first people in the list.</p>}
          </fieldset>
          <Button type="submit" loading={busy} className="w-full">{expense ? "Save changes" : "Add expense"}</Button>
        </form>
      )}
    </Modal>
  );
}
