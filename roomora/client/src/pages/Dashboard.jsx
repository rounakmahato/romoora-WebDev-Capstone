import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Users, Wallet, ArrowDownLeft, ArrowUpRight, Receipt, HandCoins, Sparkles } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth";
import { useFetch } from "../hooks";
import { fmtDate, fmtDateTime, inr } from "../money";
import ExpenseForm from "../components/ExpenseForm";
import { BalanceBanner } from "./Balances";
import { Button, Card, Empty, ErrorState, Loading, PageHeader, inputCls, cx } from "../components/ui";
import { CreateGroupModal } from "./Groups";

function Stat({ icon: Icon, label, value, tone }) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2 text-sm font-semibold text-muted"><Icon className="size-4" aria-hidden />{label}</div>
      <p className={cx("mt-2 font-display text-2xl font-bold", tone)}>{value}</p>
    </Card>
  );
}

function MonthlyChart({ data }) {
  const max = Math.max(...data.map((d) => d.total), 1);
  const name = (m) => new Date(`${m}-01T00:00:00Z`).toLocaleString("en-IN", { month: "short", timeZone: "UTC" });
  return (
    <div>
      <div className="flex h-44 items-end gap-3" role="img" aria-label={`Monthly expenses: ${data.map((d) => `${name(d.month)} ${inr(d.total)}`).join(", ")}`}>
        {data.map((d) => (
          <div key={d.month} className="flex h-full flex-1 flex-col justify-end gap-1.5" title={`${name(d.month)}: ${inr(d.total)}`}>
            <span className="text-center text-[11px] font-semibold text-muted">{d.total ? inr(d.total) : ""}</span>
            <div className="rounded-t-lg bg-brand-600" style={{ height: `${Math.max((d.total / max) * 100, d.total ? 4 : 0)}%`, minHeight: d.total ? 4 : 0 }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-3 border-t border-line pt-2">{data.map((d) => <span key={d.month} className="flex-1 text-center text-xs text-muted">{name(d.month)}</span>)}</div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const groups = useFetch(() => api.get("/groups"), []);
  const [chosen, setChosen] = useState(() => localStorage.getItem("roomora.group") || ""); // UI preference only
  const list = groups.data?.groups ?? [];
  const gid = list.find((g) => g.id === chosen)?.id ?? list[0]?.id;
  useEffect(() => { if (gid) localStorage.setItem("roomora.group", gid); }, [gid]);
  const sum = useFetch(() => (gid ? api.get(`/groups/${gid}/summary`) : Promise.resolve(null)), [gid]);
  const ins = useFetch(() => (gid ? api.get(`/groups/${gid}/insights`) : Promise.resolve(null)), [gid]);
  const [modal, setModal] = useState(null);

  if (groups.loading) return <Loading />;
  if (groups.error) return <ErrorState error={groups.error} onRetry={groups.reload} />;
  if (!list.length) return (
    <div>
      <PageHeader title={`Hi ${user.name.split(" ")[0]}`} />
      <Empty icon={Users} title="Start with a group" action={<div className="flex justify-center gap-2"><Button onClick={() => setModal("create")}>Create a group</Button><Link to="/groups"><Button variant="secondary">Join with a code</Button></Link></div>}>Your dashboard fills up once you've created or joined a group and added an expense.</Empty>
      {modal && <CreateGroupModal onClose={() => setModal(null)} />}
    </div>
  );

  const s = sum.data;
  return (
    <div>
      <PageHeader title={`Hi ${user.name.split(" ")[0]}`} sub="Here's where your group stands."
        action={<div className="flex gap-2">
          <select aria-label="Group" className={`${inputCls} !w-auto`} value={gid} onChange={(e) => setChosen(e.target.value)}>{list.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
          <Button onClick={() => setModal("expense")}><Plus className="size-4" />Add expense</Button>
        </div>} />
      {sum.error ? <ErrorState error={sum.error} onRetry={sum.reload} /> : !s ? <Loading /> : (
        <div className="space-y-6">
          <BalanceBanner s={s} />
          <Card className="p-5 space-y-4 border-brand-600/30 bg-brand-50/5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="size-4 text-brand-700" aria-hidden />
                <h2 className="font-display text-lg font-bold">AI Expense Insights</h2>
              </div>
              {ins.data?.currentMonth && <span className="rounded-full bg-brand-600/15 px-2.5 py-0.5 text-xs font-semibold text-brand-700">{ins.data.currentMonth}</span>}
            </div>
            {ins.loading ? <p className="text-sm text-muted">Analyzing your group's expenses…</p> : ins.error ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted">Insights couldn't load: {ins.error.message || "Request failed"}</p>
                <Button variant="secondary" onClick={ins.reload}>Retry</Button>
              </div>
            ) : ins.data ? <>
              <p className="text-sm text-muted leading-relaxed">{ins.data.summary}</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-line p-3.5">
                  <p className="text-xs text-muted">Next month forecast</p>
                  <p className="mt-1 font-display text-xl font-bold text-brand-700">{inr(ins.data.forecast?.predictedTotal || 0)}</p>
                  <p className="text-[11px] text-muted">Confidence: {ins.data.forecast?.confidence || "Low"}</p>
                </div>
                <div className="rounded-xl border border-line p-3.5">
                  <p className="text-xs text-muted">Top category</p>
                  <p className="mt-1 font-semibold">{ins.data.patterns?.topCategories?.[0]?.category || "N/A"}</p>
                  <p className="text-[11px] text-muted">{ins.data.patterns?.weekendPct ?? 0}% spent on weekends</p>
                </div>
                <div className="rounded-xl border border-line p-3.5">
                  <p className="text-xs text-muted">Unusual spending</p>
                  <p className="mt-1 font-semibold text-owe">{ins.data.anomalies?.length || 0} alert(s)</p>
                  <p className="truncate text-[11px] text-muted">{ins.data.anomalies?.[0]?.title || "All categories normal"}</p>
                </div>
              </div>
            </> : <p className="text-sm text-muted">Add expenses to generate insights.</p>}
          </Card>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat icon={Wallet} label="Group expenses" value={inr(s.totalExpenses)} />
            <Stat icon={Receipt} label="My contribution" value={inr(s.myContribution)} />
            <Stat icon={ArrowUpRight} label="I need to pay" value={inr(s.iOwe)} tone={s.iOwe ? "text-owe" : ""} />
            <Stat icon={ArrowDownLeft} label="Owed to me" value={inr(s.owedToMe)} tone={s.owedToMe ? "text-brand-700" : ""} />
          </div>
          <Card className="p-5"><h2 className="mb-4 font-display text-lg font-bold">Spending by month</h2><MonthlyChart data={s.monthly} /></Card>
          <div className="grid gap-6 md:grid-cols-2">
            <Card className="divide-y divide-line">
              <div className="flex items-center justify-between px-5 py-4"><h2 className="font-display text-lg font-bold">Recent expenses</h2><Link className="text-sm font-semibold text-brand-700" to={`/groups/${gid}/expenses`}>View all</Link></div>
              {s.recentExpenses.length === 0 && <p className="px-5 py-6 text-sm text-muted">No expenses yet. Add your first one.</p>}
              {s.recentExpenses.map((e) => <div key={e.id} className="flex items-center justify-between gap-3 px-5 py-3.5"><div className="min-w-0"><p className="truncate font-semibold">{e.title}</p><p className="text-xs text-muted">{fmtDate(e.date)} · paid by {e.paidByName}</p></div><p className="font-semibold">{inr(e.amount)}</p></div>)}
            </Card>
            <Card className="divide-y divide-line">
              <div className="flex items-center justify-between px-5 py-4"><h2 className="font-display text-lg font-bold">Recent settlements</h2><Link className="text-sm font-semibold text-brand-700" to={`/groups/${gid}/settlements`}>View all</Link></div>
              {s.recentSettlements.length === 0 && <p className="flex items-center gap-2 px-5 py-6 text-sm text-muted"><HandCoins className="size-4" />No payments recorded yet.</p>}
              {s.recentSettlements.map((p) => <div key={p.id} className="flex items-center justify-between gap-3 px-5 py-3.5"><div className="min-w-0"><p className="truncate font-semibold">{p.fromName} paid {p.toName}</p><p className="text-xs text-muted">{fmtDateTime(p.createdAt)} · {p.status === "CONFIRMED" ? "Confirmed" : p.status === "REPORTED" ? "Waiting for confirmation" : p.status.toLowerCase()}</p></div><p className="font-semibold">{inr(p.amount)}</p></div>)}
            </Card>
          </div>
        </div>
      )}
      {modal === "expense" && <ExpenseForm groupId={gid} onClose={() => setModal(null)} onSaved={() => { sum.reload(); ins.reload(); }} />}
    </div>
  );
}
