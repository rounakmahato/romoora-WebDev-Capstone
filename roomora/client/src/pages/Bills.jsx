import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, Repeat, Trash2, FilePlus2 } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth";
import { useFetch } from "../hooks";
import { BILL_CATEGORIES, fmtDate, inr, toPaise, today } from "../money";
import { Alert, Button, Card, ConfirmDialog, Empty, ErrorState, Field, Loading, Modal, cx, inputCls, useToast } from "../components/ui";

const FREQ = { WEEKLY: "Weekly", MONTHLY: "Monthly", QUARTERLY: "Every 3 months", YEARLY: "Yearly" };

function dueLabel(iso) {
  const days = Math.round((new Date(iso) - new Date(today())) / 864e5);
  if (days < 0) return [`Overdue by ${-days} ${days === -1 ? "day" : "days"}`, "text-owe"];
  if (days === 0) return ["Due today", "text-owe"];
  return [`Due in ${days} ${days === 1 ? "day" : "days"}`, "text-muted"];
}

function BillForm({ groupId, members, onClose, onSaved }) {
  const { user } = useAuth(); const toast = useToast();
  const [f, setF] = useState({ title: "", amount: "", category: "Rent", paidById: user.id, frequency: "MONTHLY", nextDue: today() });
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  return (
    <Modal title="New recurring bill" onClose={onClose}>
      <form className="space-y-4" onSubmit={async (e) => {
        e.preventDefault(); setError(""); const amount = toPaise(f.amount);
        if (!amount) return setError("Enter the bill amount, like 12000 or 599.");
        setBusy(true);
        try { await api.post(`/groups/${groupId}/bills`, { ...f, amount }); toast("Recurring bill created"); onSaved(); onClose(); }
        catch (err) { setError(err.message); setBusy(false); }
      }}>
        {error && <Alert>{error}</Alert>}
        <Field label="Bill name"><input className={inputCls} required maxLength={60} placeholder="Monthly rent" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount (₹)"><input className={inputCls} inputMode="decimal" required value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
          <Field label="Category"><select className={inputCls} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{BILL_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Repeats"><select className={inputCls} value={f.frequency} onChange={(e) => setF({ ...f, frequency: e.target.value })}>{Object.entries(FREQ).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Next due date"><input type="date" required className={inputCls} value={f.nextDue} onChange={(e) => setF({ ...f, nextDue: e.target.value })} /></Field>
        </div>
        <Field label="Paid by" hint="Each bill is split equally between current members."><select className={inputCls} value={f.paidById} onChange={(e) => setF({ ...f, paidById: e.target.value })}>{members.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}</select></Field>
        <Button type="submit" loading={busy} className="w-full">Create bill</Button>
      </form>
    </Modal>
  );
}

export default function Bills() {
  const { group, members } = useOutletContext();
  const toast = useToast();
  const [form, setForm] = useState(false); const [del, setDel] = useState(null); const [busyId, setBusyId] = useState(null);
  const q = useFetch(() => api.get(`/groups/${group.id}/bills`), [group.id]);

  const generate = async (b) => {
    setBusyId(b.id);
    try { await api.post(`/groups/${group.id}/bills/${b.id}/generate`); toast(`${b.title} added to expenses`); } catch (e) { toast(e.message, "error"); }
    setBusyId(null); q.reload();
  };

  return (
    <div>
      <div className="mb-5 flex items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-muted">Roomora doesn't add bills automatically. When one is due, press "Add to expenses" and it's split equally between current members.</p>
        <Button onClick={() => setForm(true)}><Plus className="size-4" />New bill</Button>
      </div>
      {q.loading && !q.data ? <Loading /> : q.error ? <ErrorState error={q.error} onRetry={q.reload} /> :
        q.data.bills.length === 0 ? <Empty icon={Repeat} title="No recurring bills" action={<Button onClick={() => setForm(true)}>Add a recurring bill</Button>}>Add rent, electricity, Wi-Fi, water or maintenance once and keep track of what's due.</Empty> : (
          <Card className="divide-y divide-line">
            {q.data.bills.map((b) => {
              const [label, tone] = dueLabel(b.nextDue);
              return (
                <div key={b.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{b.title}</p>
                    <p className="text-xs text-muted">{b.category} · {FREQ[b.frequency]} · paid by {b.paidByName}</p>
                    <p className="mt-1 text-xs"><span className="text-muted">Next: {fmtDate(b.nextDue)} · </span><span className={cx("font-semibold", tone)}>{label}</span></p>
                  </div>
                  <p className="font-display text-lg font-bold">{inr(b.amount)}</p>
                  <Button size="sm" loading={busyId === b.id} onClick={() => generate(b)}><FilePlus2 className="size-4" />Add to expenses</Button>
                  <Button size="sm" variant="ghost" aria-label={`Delete ${b.title}`} onClick={() => setDel(b)}><Trash2 className="size-4" /></Button>
                </div>
              );
            })}
          </Card>
        )}
      {form && <BillForm groupId={group.id} members={members} onClose={() => setForm(false)} onSaved={q.reload} />}
      {del && <ConfirmDialog danger title="Delete this bill?" confirmLabel="Delete bill" message="Expenses already added from this bill stay in your history. Only future reminders stop."
        onConfirm={async () => { try { await api.del(`/groups/${group.id}/bills/${del.id}`); toast("Bill deleted"); } catch (e) { toast(e.message, "error"); } setDel(null); q.reload(); }} onClose={() => setDel(null)} />}
    </div>
  );
}
