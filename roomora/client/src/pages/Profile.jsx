import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth";
import { Alert, Button, Card, Field, PageHeader, inputCls, useToast } from "../components/ui";

export default function Profile() {
  const { user, setUser, logout } = useAuth();
  const toast = useToast(); const navigate = useNavigate();
  const [f, setF] = useState({ name: user.name, upiId: user.upiId || "" });
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  return (
    <div className="max-w-xl">
      <PageHeader title="Profile" sub="Your details are only visible to people in your groups." />
      <Card className="p-6">
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault(); setError(""); setBusy(true);
          try { const d = await api.patch("/auth/me", f); setUser(d.user); toast("Profile saved"); }
          catch (err) { setError(err.message); } finally { setBusy(false); }
        }}>
          {error && <Alert>{error}</Alert>}
          <Field label="Name"><input className={inputCls} required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Email"><input className={`${inputCls} bg-paper`} value={user.email} disabled /></Field>
          <Field label="UPI ID (optional)" hint="Flatmates can copy this when they pay you. Never enter a UPI PIN here."><input className={inputCls} placeholder="name@bank" value={f.upiId} onChange={(e) => setF({ ...f, upiId: e.target.value })} /></Field>
          <Button type="submit" loading={busy}>Save changes</Button>
        </form>
      </Card>
      <Button variant="secondary" className="mt-6" onClick={async () => { await logout(); navigate("/"); }}><LogOut className="size-4" />Log out</Button>
    </div>
  );
}
