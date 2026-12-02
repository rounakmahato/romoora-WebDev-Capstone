import { NavLink, Outlet, useParams, Link } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { api } from "../api";
import { useFetch } from "../hooks";
import { ErrorState, Loading, cx } from "./ui";

const tabs = [
  { to: "", label: "Overview", end: true },
  { to: "expenses", label: "Expenses" },
  { to: "balances", label: "Balances" },
  { to: "settlements", label: "Settlements" },
  { to: "bills", label: "Recurring bills" },
];

export default function GroupLayout() {
  const { id } = useParams();
  const q = useFetch(() => api.get(`/groups/${id}`), [id]);

  if (q.loading && !q.data) return <Loading />;
  if (q.error) return (
    <div>
      <ErrorState error={q.error} onRetry={q.error?.status === 404 ? undefined : q.reload} />
      <Link to="/groups" className="mt-4 inline-block text-sm font-semibold text-brand-700">Back to your groups</Link>
    </div>
  );
  const ctx = { ...q.data, reload: q.reload };
  return (
    <div>
      <Link to="/groups" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink"><ChevronLeft className="size-4" />All groups</Link>
      <h1 className="font-display text-2xl font-bold sm:text-3xl">{q.data.group.name}</h1>
      <div className="-mx-4 mt-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="flex min-w-max gap-1 border-b border-line" role="tablist">
          {tabs.map((t) => (
            <NavLink key={t.label} to={t.to} end={t.end} className={({ isActive }) => cx("-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors", isActive ? "border-brand-700 text-brand-800" : "border-transparent text-muted hover:text-ink")}>{t.label}</NavLink>
          ))}
        </div>
      </div>
      <div className="mt-6"><Outlet context={ctx} /></div>
    </div>
  );
}
