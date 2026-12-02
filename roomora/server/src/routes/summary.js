import { Router } from "express";
import { prisma } from "../db.js";
import { wrap } from "../lib/http.js";
import { requireAuth, requireMember } from "../middleware.js";
import { loadBalances } from "../lib/balances.js";

const r = Router({ mergeParams: true });
r.use(requireAuth, requireMember);

r.get("/", wrap(async (req, res) => {
  const me = req.user.id;
  const groupId = req.params.id;
  const [{ expenses, net, transfers }, members, recentExpenses, recentSettlements] = await Promise.all([
    loadBalances(groupId),
    prisma.groupMember.findMany({ where: { groupId }, include: { user: true } }),
    prisma.expense.findMany({ where: { groupId }, include: { paidBy: true }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: 5 }),
    prisma.settlement.findMany({ where: { groupId }, include: { from: true, to: true }, orderBy: { createdAt: "desc" }, take: 5 }),
  ]);
  const info = Object.fromEntries(members.map((m) => [m.userId, { name: m.user?.name || "Former member", upiId: m.user?.upiId || null, active: m.active }]));
  const nm = (id) => info[id]?.name || "Former member";

  let total = 0, myPaid = 0, myShare = 0;
  const months = {};
  for (const e of expenses) {
    total += e.amount;
    if (e.paidById === me) myPaid += e.amount;
    for (const s of e.splits) if (s.userId === me) myShare += s.share;
    const k = e.date.toISOString().slice(0, 7);
    months[k] = (months[k] || 0) + e.amount;
  }
  const monthly = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const k = d.toISOString().slice(0, 7);
    monthly.push({ month: k, total: months[k] || 0 });
  }
  const myNet = net[me] || 0;
  res.json({
    totalExpenses: total, myContribution: myPaid, myShare, myNet,
    iOwe: Math.max(-myNet, 0), owedToMe: Math.max(myNet, 0),
    balances: Object.entries(net).map(([id, v]) => ({ userId: id, name: nm(id), net: v, active: !!info[id]?.active })).sort((a, b) => b.net - a.net),
    transfers: transfers.map((t) => ({ ...t, fromName: nm(t.from), toName: nm(t.to), toUpi: info[t.to]?.upiId || null })),
    monthly,
    recentExpenses: recentExpenses.map((e) => ({ id: e.id, title: e.title, amount: e.amount, category: e.category, date: e.date.toISOString().slice(0, 10), paidByName: e.paidBy?.name || "Former member" })),
    recentSettlements: recentSettlements.map((s) => ({ id: s.id, fromName: s.from?.name || "Former member", toName: s.to?.name || "Former member", amount: s.amount, status: s.status, createdAt: s.createdAt })),
  });
}));

export default r;
