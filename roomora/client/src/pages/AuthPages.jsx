import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import Logo from "../components/Logo";
import { Alert, Button, Card, Field, inputCls } from "../components/ui";

function Shell({ title, sub, children, footer }) {
  return (
    <div className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-8 flex justify-center"><Logo /></Link>
        <Card className="p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold">{title}</h1>
          <p className="mt-1 text-sm text-muted">{sub}</p>
          <div className="mt-6">{children}</div>
        </Card>
        <p className="mt-5 text-center text-sm text-muted">{footer}</p>
      </div>
    </div>
  );
}

function useAuthForm(action) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  return {
    error, busy,
    submit: async (e, body) => {
      e.preventDefault(); setError(""); setBusy(true);
      try { await action(body); navigate("/dashboard", { replace: true }); }
      catch (err) { setError(err.message); setBusy(false); }
    },
  };
}

export function Login() {
  const { user, login } = useAuth();
  const [f, setF] = useState({ email: "", password: "" });
  const form = useAuthForm(login);
  if (user) return <Navigate to="/dashboard" replace />;
  return (
    <Shell title="Welcome back" sub="Log in to see where your flat stands." footer={<>New to Roomora? <Link className="font-semibold text-brand-700" to="/signup">Create an account</Link></>}>
      <form className="space-y-4" onSubmit={(e) => form.submit(e, f)}>
        {form.error && <Alert>{form.error}</Alert>}
        <Field label="Email"><input className={inputCls} type="email" autoComplete="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Password"><input className={inputCls} type="password" autoComplete="current-password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <Button type="submit" loading={form.busy} className="w-full">Log in</Button>
      </form>
    </Shell>
  );
}

export function Signup() {
  const { user, signup } = useAuth();
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const form = useAuthForm(signup);
  if (user) return <Navigate to="/dashboard" replace />;
  return (
    <Shell title="Create your account" sub="Free to use. Takes under a minute." footer={<>Already have an account? <Link className="font-semibold text-brand-700" to="/login">Log in</Link></>}>
      <form className="space-y-4" onSubmit={(e) => form.submit(e, f)}>
        {form.error && <Alert>{form.error}</Alert>}
        <Field label="Your name"><input className={inputCls} autoComplete="name" required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Email"><input className={inputCls} type="email" autoComplete="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Password" hint="At least 8 characters."><input className={inputCls} type="password" autoComplete="new-password" required minLength={8} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <Button type="submit" loading={form.busy} className="w-full">Create account</Button>
      </form>
    </Shell>
  );
}
