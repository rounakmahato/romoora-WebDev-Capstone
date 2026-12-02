import { NavLink, Outlet, Navigate, useNavigate } from "react-router-dom";
import { LayoutDashboard, Users, UserCircle, LogOut } from "lucide-react";
import { useAuth } from "../auth";
import Logo from "./Logo";
import { Avatar, Loading, cx } from "./ui";

const nav = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/groups", label: "Groups", icon: Users },
  { to: "/profile", label: "Profile", icon: UserCircle },
];

export default function AppLayout() {
  const { user, ready, logout } = useAuth();
  const navigate = useNavigate();
  if (!ready) return <div className="mx-auto max-w-3xl p-8"><Loading /></div>;
  if (!user) return <Navigate to="/login" replace />;

  const link = ({ isActive }) => cx("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors", isActive ? "bg-brand-700 text-white" : "text-ink/80 hover:bg-brand-50");
  return (
    <div className="min-h-screen md:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-line bg-white/60 p-4 md:flex">
        <NavLink to="/dashboard" className="px-2 py-3"><Logo /></NavLink>
        <nav className="mt-6 space-y-1" aria-label="Main">
          {nav.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} className={link}><Icon className="size-5" aria-hidden />{label}</NavLink>)}
        </nav>
        <div className="mt-auto flex items-center gap-3 rounded-2xl border border-line bg-white p-3">
          <Avatar name={user.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
          <button aria-label="Log out" title="Log out" className="rounded-lg p-2 hover:bg-brand-50 cursor-pointer" onClick={async () => { await logout(); navigate("/"); }}><LogOut className="size-4" /></button>
        </div>
      </aside>

      <div className="flex-1 pb-24 md:pb-10">
        <header className="flex items-center justify-between border-b border-line bg-white/70 px-4 py-3 md:hidden">
          <Logo />
          <Avatar name={user.name} size="sm" />
        </header>
        <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 md:py-10"><Outlet /></main>
      </div>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-line bg-white/95 backdrop-blur md:hidden">
        {nav.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => cx("flex flex-col items-center gap-1 py-2.5 text-xs font-semibold", isActive ? "text-brand-700" : "text-muted")}>
            <Icon className="size-5" aria-hidden />{label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
