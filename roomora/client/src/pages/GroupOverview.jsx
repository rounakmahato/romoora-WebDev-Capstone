import { useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { RefreshCw, LogOut, UserMinus } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth";
import { Avatar, Button, Card, ConfirmDialog, CopyButton, useToast } from "../components/ui";

export default function GroupOverview() {
  const { group, members, inviteCode, myRole, reload } = useOutletContext();
  const { user } = useAuth();
  const toast = useToast(); const navigate = useNavigate();
  const [confirm, setConfirm] = useState(null);
  const owner = myRole === "OWNER";

  const removeMember = async (m) => {
    try {
      await api.del(`/groups/${group.id}/members/${m.userId}`);
      toast(m.userId === user.id ? "You left the group" : `${m.name} was removed`);
      if (m.userId === user.id) navigate("/groups"); else { setConfirm(null); reload(); }
    } catch (e) { toast(e.message, "error"); setConfirm(null); }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        {group.description && <p className="text-muted">{group.description}</p>}
        <Card className="divide-y divide-line">
          <div className="px-5 py-4"><h2 className="font-display text-lg font-bold">Members ({members.length})</h2></div>
          {members.map((m) => (
            <div key={m.userId} className="flex items-center gap-3 px-5 py-3.5">
              <Avatar name={m.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{m.name}{m.userId === user.id && <span className="font-normal text-muted"> (you)</span>}</p>
                <p className="truncate text-xs text-muted">{m.role === "OWNER" ? "Owner" : "Member"}{m.upiId ? ` · ${m.upiId}` : ""}</p>
              </div>
              {m.upiId && m.userId !== user.id && <CopyButton text={m.upiId} label="Copy UPI" />}
              {m.userId === user.id && m.role !== "OWNER" && <Button size="sm" variant="secondary" onClick={() => setConfirm(m)}><LogOut className="size-4" />Leave</Button>}
              {owner && m.userId !== user.id && <Button size="sm" variant="ghost" aria-label={`Remove ${m.name}`} onClick={() => setConfirm(m)}><UserMinus className="size-4" /></Button>}
            </div>
          ))}
        </Card>
      </div>

      <Card className="h-fit p-5">
        <h2 className="font-display text-lg font-bold">Invite flatmates</h2>
        <p className="mt-1 text-sm text-muted">Share this code. They can join from the Groups page.</p>
        <p className="mt-4 rounded-xl bg-brand-50 py-4 text-center font-mono text-2xl font-bold tracking-[.25em] text-brand-800" aria-label={`Invite code ${inviteCode}`}>{inviteCode}</p>
        <div className="mt-3 flex gap-2">
          <CopyButton text={inviteCode} label="Copy code" size="md" />
          {owner && <Button variant="secondary" onClick={async () => { try { await api.post(`/groups/${group.id}/regenerate-invite`); toast("New invite code created. The old one no longer works."); reload(); } catch (e) { toast(e.message, "error"); } }}><RefreshCw className="size-4" />New code</Button>}
        </div>
      </Card>

      {confirm && (
        <ConfirmDialog danger title={confirm.userId === user.id ? "Leave this group?" : `Remove ${confirm.name}?`} confirmLabel={confirm.userId === user.id ? "Leave group" : "Remove"}
          message="Their past expenses and payments stay in the group's history. You can only do this once their balance is settled." onConfirm={() => removeMember(confirm)} onClose={() => setConfirm(null)} />
      )}
    </div>
  );
}
