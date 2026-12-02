import { useNavigate, useOutletContext } from "react-router-dom";
import { ArrowRight, PartyPopper } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth";
import { useFetch } from "../hooks";
import { inr } from "../money";
import { Avatar, Button, Card, ErrorState, Loading, cx } from "../components/ui";

export function BalanceBanner({ s }) {
  const settled = s.myNet === 0;
  return (
    <Card className={cx("p-6", settled ? "bg-brand-50" : s.myNet > 0 ? "bg-brand-50" : "bg-owe-50")}>
      <p className="text-sm font-semibold text-muted">Your balance</p>
      {settled ? <p className="mt-1 flex items-center gap-2 font-display text-3xl font-bold text-brand-800"><PartyPopper className="size-7" aria-hidden />You are settled up</p> : s.myNet > 0
        ? <p className="mt-1 font-display text-3xl font-bold text-brand-800">You are owed {inr(s.myNet)}</p>
        : <p className="mt-1 font-display text-3xl font-bold text-owe">You owe {inr(-s.myNet)}</p>}
    </Card>
  );
}

export default function Balances() {
  const { group } = useOutletContext();
  const { user } = useAuth();
  const navigate = useNavigate();
  const q = useFetch(() => api.get(`/groups/${group.id}/summary`), [group.id]);
  if (q.loading && !q.data) return <Loading />;
  if (q.error) return <ErrorState error={q.error} onRetry={q.reload} />;
  const s = q.data;
  return (
    <div className="space-y-6">
      <BalanceBanner s={s} />
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="divide-y divide-line">
          <div className="px-5 py-4"><h2 className="font-display text-lg font-bold">Everyone's balance</h2></div>
          {s.balances.length === 0 && <p className="px-5 py-6 text-sm text-muted">Balances appear once you add an expense.</p>}
          {s.balances.map((b) => (
            <div key={b.userId} className="flex items-center gap-3 px-5 py-3.5">
              <Avatar name={b.name} size="sm" />
              <p className="flex-1 truncate font-semibold">{b.name}{b.userId === user.id && <span className="font-normal text-muted"> (you)</span>}{!b.active && <span className="font-normal text-muted"> · left</span>}</p>
              <p className={cx("font-semibold", b.net > 0 ? "text-brand-700" : b.net < 0 ? "text-owe" : "text-muted")}>{b.net > 0 ? `is owed ${inr(b.net)}` : b.net < 0 ? `owes ${inr(-b.net)}` : "settled up"}</p>
            </div>
          ))}
        </Card>
        <Card className="divide-y divide-line">
          <div className="px-5 py-4"><h2 className="font-display text-lg font-bold">Who pays whom</h2><p className="text-xs text-muted">The fewest payments that settle the group.</p></div>
          {s.transfers.length === 0 && <p className="px-5 py-6 text-sm text-muted">Nothing to pay right now.</p>}
          {s.transfers.map((t, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 px-5 py-3.5">
              <p className="flex flex-1 items-center gap-2 text-sm font-semibold">{t.from === user.id ? "You" : t.fromName}<ArrowRight className="size-4 text-muted" aria-hidden />{t.to === user.id ? "you" : t.toName}</p>
              <p className="font-display font-bold">{inr(t.amount)}</p>
              {t.from === user.id && <Button size="sm" onClick={() => navigate(`/groups/${group.id}/settlements?pay=${t.to}&amount=${t.amount}`)}>Record payment</Button>}
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
