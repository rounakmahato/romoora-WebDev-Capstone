import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, KeyRound, Users, ChevronRight } from "lucide-react";
import { api } from "../api";
import { useFetch } from "../hooks";
import { Alert, Button, Card, Empty, ErrorState, Field, Loading, Modal, PageHeader, inputCls, useToast } from "../components/ui";

const TYPES = { FLAT: "Flat", HOSTEL: "Hostel", ROOMMATES: "Roommates", PG: "PG" };

export function CreateGroupModal({ onClose }) {
  const [f, setF] = useState({ name: "", type: "FLAT", description: "" });
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const navigate = useNavigate(); const toast = useToast();
  return (
    <Modal title="Create a group" onClose={onClose}>
      <form className="space-y-4" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError("");
        try { const d = await api.post("/groups", { ...f, description: f.description || undefined }); toast("Group created"); navigate(`/groups/${d.group.id}`); }
        catch (err) { setError(err.message); setBusy(false); }
      }}>
        {error && <Alert>{error}</Alert>}
        <Field label="Group name"><input className={inputCls} required minLength={2} maxLength={60} placeholder="Flat 302" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Type"><select className={inputCls} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Description (optional)"><input className={inputCls} maxLength={200} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <Button type="submit" loading={busy} className="w-full">Create group</Button>
      </form>
    </Modal>
  );
}

function JoinModal({ onClose }) {
  const [code, setCode] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const navigate = useNavigate(); const toast = useToast();
  return (
    <Modal title="Join with an invite code" onClose={onClose}>
      <form className="space-y-4" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError("");
        try { const d = await api.post("/groups/join", { code }); toast("You've joined the group"); navigate(`/groups/${d.group.id}`); }
        catch (err) { setError(err.message); setBusy(false); }
      }}>
        {error && <Alert>{error}</Alert>}
        <Field label="Invite code" hint="Ask a flatmate for the code on their group page."><input className={`${inputCls} font-mono uppercase tracking-widest`} required value={code} onChange={(e) => setCode(e.target.value)} /></Field>
        <Button type="submit" loading={busy} className="w-full">Join group</Button>
      </form>
    </Modal>
  );
}

export default function Groups() {
  const q = useFetch(() => api.get("/groups"), []);
  const [modal, setModal] = useState(null);
  return (
    <div>
      <PageHeader title="Your groups" sub="Every flat, hostel room or trip you share costs in."
        action={<div className="flex gap-2"><Button variant="secondary" onClick={() => setModal("join")}><KeyRound className="size-4" />Join with code</Button><Button onClick={() => setModal("create")}><Plus className="size-4" />New group</Button></div>} />
      {q.loading ? <Loading /> : q.error ? <ErrorState error={q.error} onRetry={q.reload} /> :
        q.data.groups.length === 0 ? (
          <Empty icon={Users} title="No groups yet" action={<div className="flex justify-center gap-2"><Button onClick={() => setModal("create")}>Create a group</Button><Button variant="secondary" onClick={() => setModal("join")}>Join with code</Button></div>}>Create a group for your flat or join one with an invite code from a flatmate.</Empty>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {q.data.groups.map((g) => (
              <Link key={g.id} to={`/groups/${g.id}`} className="group">
                <Card className="flex items-center justify-between p-5 transition-colors group-hover:border-brand-600">
                  <div className="min-w-0">
                    <p className="truncate font-display text-lg font-bold">{g.name}</p>
                    <p className="mt-0.5 text-sm text-muted">{TYPES[g.type] || g.type} · {g.memberCount} {g.memberCount === 1 ? "member" : "members"}{g.role === "OWNER" ? " · You own this" : ""}</p>
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
                </Card>
              </Link>
            ))}
          </div>
        )}
      {modal === "create" && <CreateGroupModal onClose={() => setModal(null)} />}
      {modal === "join" && <JoinModal onClose={() => setModal(null)} />}
    </div>
  );
}
