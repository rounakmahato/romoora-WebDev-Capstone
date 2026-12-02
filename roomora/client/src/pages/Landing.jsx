import { Link } from "react-router-dom";
import { Receipt, Scale, HandCoins, Repeat, Smartphone, ShieldCheck } from "lucide-react";
import Logo from "../components/Logo";
import { Card } from "../components/ui";
import { useAuth } from "../auth";

const features = [
  { icon: Receipt, title: "Add an expense in seconds", text: "Log who paid, pick who shared it, and Roomora splits it to the paisa. Edit or delete any time." },
  { icon: Scale, title: "Balances that explain themselves", text: "See exactly what you owe or are owed, and the fewest payments that settle the whole flat." },
  { icon: HandCoins, title: "Settle at your own pace", text: "Record full or partial payments. A payment counts once the person receiving it confirms." },
  { icon: Smartphone, title: "UPI-friendly", text: "Save your UPI ID, copy a flatmate's with one tap, or open your UPI app with the amount filled in." },
  { icon: Repeat, title: "Recurring bills", text: "Rent, electricity, Wi-Fi, water, maintenance. See what's due and add the next bill in one click." },
  { icon: ShieldCheck, title: "Private to your group", text: "Only people in your group can see its expenses. Invite flatmates with a code." },
];

const sample = [
  { name: "Aman", note: "is owed", amt: "₹1,250", pos: true },
  { name: "Riya", note: "owes", amt: "₹800", pos: false },
  { name: "Rahul", note: "owes", amt: "₹450", pos: false },
];

export default function Landing() {
  const { user } = useAuth();
  return (
    <div>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-2 text-sm font-semibold" aria-label="Account">
          {user ? <Link to="/dashboard" className="rounded-xl bg-brand-700 px-4 py-2 text-white">Open dashboard</Link> : <>
            <Link to="/login" className="rounded-xl px-4 py-2 hover:bg-brand-50">Log in</Link>
            <Link to="/signup" className="rounded-xl bg-brand-700 px-4 py-2 text-white hover:bg-brand-800">Sign up</Link>
          </>}
        </nav>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-10 md:grid-cols-[1.1fr_1fr] md:pt-20">
        <div>
          <h1 className="font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">Shared living, without the money awkwardness.</h1>
          <p className="mt-5 max-w-lg text-lg text-muted">Roomora helps flatmates and hostel roommates split bills, see who owes whom, and settle up, so nobody has to chase anybody.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/signup" className="rounded-xl bg-brand-700 px-6 py-3 font-semibold text-white shadow-sm hover:bg-brand-800">Get started</Link>
            <a href="#features" className="rounded-xl border border-line bg-white px-6 py-3 font-semibold hover:bg-brand-50">Explore features</a>
          </div>
        </div>
        <Card className="p-5 sm:p-6" aria-label="Example of a flat's balances">
          <div className="flex items-center justify-between">
            <p className="font-display text-lg font-bold">Flat 302</p>
            <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-800">Example</span>
          </div>
          <ul className="mt-4 divide-y divide-line">
            {sample.map((s) => (
              <li key={s.name} className="flex items-center justify-between py-3.5">
                <span className="font-semibold">{s.name} <span className="font-normal text-muted">{s.note}</span></span>
                <span className={`font-display text-xl font-bold ${s.pos ? "text-brand-700" : "text-owe"}`}>{s.amt}</span>
              </li>
            ))}
          </ul>
          <div className="mt-2 rounded-xl bg-brand-50 p-3.5 text-sm text-brand-800">Riya pays Aman ₹800 and Rahul pays Aman ₹450. Two payments settle everything.</div>
        </Card>
      </section>

      <section id="features" className="border-y border-line bg-white/60 py-20">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="font-display text-3xl font-bold">Everything a shared flat needs, nothing it doesn't</h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ icon: Icon, title, text }) => (
              <Card key={title} className="p-6">
                <div className="grid size-11 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon className="size-5" aria-hidden /></div>
                <h3 className="mt-4 font-display text-lg font-bold">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="font-display text-3xl font-bold">How it works</h2>
        <ol className="mt-8 grid gap-5 md:grid-cols-3">
          {[
            ["Create a group", "Start a group for your flat, hostel room or PG and share the invite code."],
            ["Add what you spend", "Log shared expenses as they happen. Roomora keeps everyone's balance up to date."],
            ["Settle up", "Pay by UPI, cash or bank transfer, record it, and the receiver confirms."],
          ].map(([t, d], i) => (
            <li key={t} className="rounded-2xl border border-line bg-white p-6">
              <span className="font-display text-3xl font-bold text-brand-600">{i + 1}</span>
              <h3 className="mt-2 font-display text-lg font-bold">{t}</h3>
              <p className="mt-1 text-sm text-muted">{d}</p>
            </li>
          ))}
        </ol>
        <div className="mt-12 rounded-3xl bg-brand-800 p-8 text-white sm:p-12">
          <h2 className="font-display text-3xl font-bold">Ready to stop keeping score in your head?</h2>
          <Link to="/signup" className="mt-6 inline-block rounded-xl bg-white px-6 py-3 font-semibold text-brand-800">Create your free account</Link>
        </div>
      </section>

      <footer className="border-t border-line py-8 text-center text-sm text-muted">
        <Logo className="!text-base" /> <p className="mt-2">Shared living, without the money awkwardness.</p>
      </footer>
    </div>
  );
}
