import { useEffect, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { Plus, ArrowRight, ExternalLink, HandCoins } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth";
import { useFetch } from "../hooks";
import { fmtDateTime, inr, toPaise, upiLink } from "../money";
import { Alert, Button, Card, CopyButton, Empty, ErrorState, Field, Loading, Modal, cx, inputCls, useToast } from "../components/ui";

const STATUS = {
  REPORTED: ["Waiting for confirmation", "bg-[#f6ecd3] text-[#7a5516]"],
  CONFIRMED: ["Confirmed", "bg-brand-50 text-brand-800"],
  REJECTED: ["Rejected", "bg-owe-50 text-owe"],
  CANCELLED: ["Cancelled", "bg-[#ece8de] text-muted"],
};

function PayModal({ groupId, members, preset, onClose, onSaved }) {
  const { user } = useAuth(); const toast = useToast();
  const others = members.filter((m) => m.userId !== user.id);
  const [f, setF] = useState({ toId: preset?.to || others[0]?.userId || "", amount: preset?.amount ? String(preset.amount / 100) : "", method: "UPI", note: "" });
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const to = others.find((m) => m.userId === f.toId);
  const paise = toPaise(f.amount);
  return (
    <Modal title="Record a payment" onClose={onClose}>
      <form className="space-y-4" onSubmit={async (e) => {
        e.preventDefault(); setError("");
        if (!paise) return setError("Enter the amount you paid, like 300 or 150.50.");
        setBusy(true);
        try { await api.post(`/groups/${groupId}/settlements`, { toId: f.toId, amount: paise, method: f.method, note: f.note || undefined }); toast(`Payment recorded. It counts once ${to?.name} confirms.`); onSaved(); onClose(); }
        catch (err) { setError(err.message); setBusy(false); }
      }}>
        {error && <Alert>{error}</Alert>}
        <Field label="You paid"><select className={inputCls} value={f.toId} onChange={(e) => setF({ ...f, toId: e.target.value })}>{others.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}</select></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount (₹)" hint="Partial payments are fine."><input className={inputCls} inputMode="decimal" required value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
          <Field label="Paid by"><select className={inputCls} value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}><option value="UPI">UPI</option><option value="CASH">Cash</option><option value="BANK">Bank transfer</option><option value="OTHER">Other</option></select></Field>
        </div>
        <Field label="Note (optional)"><input className={inputCls} maxLength={120} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        {f.method === "UPI" && to && (
          <div className="rounded-xl bg-brand-50 p-4 text-sm">
            {to.upiId ? <>
              <p className="font-semibold">{to.name}'s UPI ID</p>
              <p className="mt-1 break-all font-mono">{to.upiId}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <CopyButton text={to.upiId} label="Copy UPI ID" />
                {paise > 0 && <CopyButton text={(paise / 100).toFixed(2)} label="Copy amount" />}
                <a className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-1.5 text-sm font-semibold hover:bg-brand-50" href={upiLink(to.upiId, to.name, paise)}><ExternalLink className="size-4" />Open UPI app</a>
              </div>
            </> : <p>{to.name} hasn't added a UPI ID yet. You can still pay another way and record it here.</p>}
            <p className="mt-3 text-xs text-muted">Opening a UPI app doesn't record anything. Pay first, then press the button below.</p>
          </div>
        )}
        <Button type="submit" loading={busy} className="w-full">I've paid, record it</Button>
      </form>
    </Modal>
  );
}

export default function Settlements() {
  const { group, members } = useOutletContext();
  const { user } = useAuth(); const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [pay, setPay] = useState(null);
  const q = useFetch(() => api.get(`/groups/${group.id}/settlements`), [group.id]);

  useEffect(() => { // arriving from "Record payment" on the Balances page
    const to = params.get("pay");
    if (to) { setPay({ to, amount: Number(params.get("amount")) || 0 }); setParams({}, { replace: true }); }
  }, [params, setParams]);

  const act = async (s, action, msg) => {
    try { await api.post(`/groups/${group.id}/settlements/${s.id}/${action}`); toast(msg); q.reload(); }
    catch (e) { toast(e.message, "error"); q.reload(); }
  };

  return (
    <div>
      <div className="mb-5 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">Payments count towards balances once the person receiving them confirms.</p>
        <Button onClick={() => setPay({})} disabled={members.length < 2}><Plus className="size-4" />Record payment</Button>
      </div>
      {q.loading && !q.data ? <Loading /> : q.error ? <ErrorState error={q.error} onRetry={q.reload} /> :
        q.data.settlements.length === 0 ? <Empty icon={HandCoins} title="No payments yet" action={members.length > 1 && <Button onClick={() => setPay({})}>Record a payment</Button>}>When someone pays a flatmate back, record it here and it will show up in the history.</Empty> : (
          <Card className="divide-y divide-line">
            {q.data.settlements.map((s) => {
              const [label, tone] = STATUS[s.status];
              const incoming = s.status === "REPORTED" && s.toId === user.id;
              return (
                <div key={s.id} className={cx("px-5 py-4", incoming && "bg-brand-50/60")}>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <p className="flex items-center gap-2 font-semibold">{s.fromId === user.id ? "You" : s.fromName}<ArrowRight className="size-4 text-muted" aria-hidden />{s.toId === user.id ? "you" : s.toName}</p>
                    <p className="font-display text-lg font-bold">{inr(s.amount)}</p>
                    <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-semibold", tone)}>{label}</span>
                    <span className="ml-auto text-xs text-muted">{fmtDateTime(s.createdAt)} · {s.method.toLowerCase()}</span>
                  </div>
                  {s.note && <p className="mt-1 text-sm text-muted">{s.note}</p>}
                  {incoming && <div className="mt-3 flex flex-wrap items-center gap-2"><span className="text-sm">Did you receive this?</span><Button size="sm" onClick={() => act(s, "confirm", "Payment confirmed. Balances updated.")}>Yes, confirm</Button><Button size="sm" variant="danger" onClick={() => act(s, "reject", "Payment rejected")}>No, reject</Button></div>}
                  {s.status === "REPORTED" && s.fromId === user.id && <div className="mt-3"><Button size="sm" variant="secondary" onClick={() => act(s, "cancel", "Payment cancelled")}>Cancel this payment</Button></div>}
                </div>
              );
            })}
          </Card>
        )}
      {pay && <PayModal groupId={group.id} members={members} preset={pay} onClose={() => setPay(null)} onSaved={q.reload} />}
    </div>
  );
}
