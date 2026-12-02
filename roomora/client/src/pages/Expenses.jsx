import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, Pencil, Trash2, Receipt } from "lucide-react";
import { api } from "../api";
import { useFetch } from "../hooks";
import { CATEGORIES, fmtDate, inr } from "../money";
import ExpenseForm from "../components/ExpenseForm";
import { Button, Card, ConfirmDialog, Empty, ErrorState, Loading, inputCls, useToast } from "../components/ui";

export default function Expenses() {
  const { group } = useOutletContext();
  const toast = useToast();
  const [filters, setFilters] = useState({ category: "", from: "", to: "" });
  const [form, setForm] = useState(null); // null | "new" | expense
  const [del, setDel] = useState(null);
  const [updatingSplit, setUpdatingSplit] = useState(null);
  const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
  const q = useFetch(() => api.get(`/groups/${group.id}/expenses${qs ? `?${qs}` : ""}`), [group.id, qs]);
  const total = q.data?.expenses.reduce((s, e) => s + e.amount, 0) ?? 0;

  const toggleSplitStatus = async (expenseId, split) => {
    if (!split?.id || updatingSplit) return;
    const nextStatus = split.status === "PAID" ? "PENDING" : "PAID";
    setUpdatingSplit(split.id);
    try {
      await api.patch(`/groups/${group.id}/expenses/${expenseId}/splits/${split.id}`, {
        status: nextStatus,
      });
      toast(`Split marked ${nextStatus.toLowerCase()}`);
      await q.reload();
    } catch (error) {
      toast(error.message || "Could not update split status.", "error");
    } finally {
      setUpdatingSplit(null);
    }
  };

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <div><label className="mb-1 block text-xs font-semibold text-muted">Category</label>
          <select className={`${inputCls} !w-40`} value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })}><option value="">All categories</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
        <div><label className="mb-1 block text-xs font-semibold text-muted">From</label><input type="date" className={`${inputCls} !w-40`} value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} /></div>
        <div><label className="mb-1 block text-xs font-semibold text-muted">To</label><input type="date" className={`${inputCls} !w-40`} value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} /></div>
        {qs && <Button variant="ghost" size="sm" onClick={() => setFilters({ category: "", from: "", to: "" })}>Clear filters</Button>}
        <Button className="ml-auto" onClick={() => setForm("new")}><Plus className="size-4" />Add expense</Button>
      </div>

      {q.loading && !q.data ? <Loading /> : q.error ? <ErrorState error={q.error} onRetry={q.reload} /> :
        q.data.expenses.length === 0 ? (
          <Empty icon={Receipt} title={qs ? "No expenses match these filters" : "No expenses yet"} action={!qs && <Button onClick={() => setForm("new")}>Add the first expense</Button>}>
            {qs ? "Try a different category or date range." : "Add what you've spent together and Roomora will work out who owes whom."}
          </Empty>
        ) : (
          <>
            <p className="mb-3 text-sm text-muted">{q.data.expenses.length} {q.data.expenses.length === 1 ? "expense" : "expenses"} · {inr(total)} in total</p>
            <Card className="divide-y divide-line">
              {q.data.expenses.map((e) => (
                <div key={e.id} className="flex items-center gap-3 px-4 py-4 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{e.title}</p>
                    <p className="mt-0.5 text-xs text-muted">{e.category} · {fmtDate(e.date)} · paid by {e.paidByName} · split {e.splits.length} {e.splits.length === 1 ? "way" : "ways"}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {e.splits.map((s) => (
                        <button
                          key={s.id || s.userId}
                          type="button"
                          onClick={() => s.id && toggleSplitStatus(e.id, s)}
                          disabled={!s.id || updatingSplit === s.id || updatingSplit !== null}
                          title="Click to toggle Paid / Pending"
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium border transition disabled:cursor-wait disabled:opacity-60 ${
                            s.status === "PAID"
                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                              : "border-amber-500/30 bg-amber-500/10 text-amber-300"
                          }`}
                        >
                          <span>{s.name}</span>
                          <span className="opacity-75">· {s.status || "PENDING"}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="font-display text-lg font-bold">{inr(e.amount)}</p>
                  {e.canEdit && <div className="flex">
                    <Button size="sm" variant="ghost" aria-label={`Edit ${e.title}`} onClick={() => setForm(e)}><Pencil className="size-4" /></Button>
                    <Button size="sm" variant="ghost" aria-label={`Delete ${e.title}`} onClick={() => setDel(e)}><Trash2 className="size-4" /></Button>
                  </div>}
                </div>
              ))}
            </Card>
          </>
        )}
      {form && <ExpenseForm groupId={group.id} expense={form === "new" ? undefined : form} onClose={() => setForm(null)} onSaved={q.reload} />}
      {del && <ConfirmDialog danger title="Delete this expense?" confirmLabel="Delete expense" message={`"${del.title}" (${inr(del.amount)}) will be removed and everyone's balances will update.`}
        onConfirm={async () => { try { await api.del(`/groups/${group.id}/expenses/${del.id}`); toast("Expense deleted"); setDel(null); q.reload(); } catch (e) { toast(e.message, "error"); setDel(null); } }} onClose={() => setDel(null)} />}
    </div>
  );
}
