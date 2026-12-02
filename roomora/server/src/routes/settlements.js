import { Router } from "express";
import { prisma } from "../db.js";
import { HttpError, wrap, parse, z } from "../lib/http.js";
import { requireAuth, requireMember } from "../middleware.js";
import { paise } from "../lib/shapes.js";

const r = Router({ mergeParams: true });
r.use(requireAuth, requireMember);

const view = (s) => ({
  id: s.id, fromId: s.fromId, fromName: s.from.name, toId: s.toId, toName: s.to.name, toUpi: s.to.upiId,
  amount: s.amount, method: s.method, note: s.note, status: s.status, createdAt: s.createdAt, resolvedAt: s.resolvedAt,
});
const include = { from: true, to: true };

r.get("/", wrap(async (req, res) => {
  const rows = await prisma.settlement.findMany({ where: { groupId: req.params.id }, include, orderBy: { createdAt: "desc" } });
  res.json({ settlements: rows.map(view) });
}));

// The payer reports a payment. It only affects balances once the receiver confirms it.
r.post("/", wrap(async (req, res) => {
  const d = parse(z.object({
    toId: z.string(), amount: paise,
    method: z.enum(["UPI", "CASH", "BANK", "OTHER"]).default("UPI"),
    note: z.string().trim().max(120).optional(),
  }), req.body);
  if (d.toId === req.user.id) throw new HttpError(400, "You can't record a payment to yourself.");
  const to = await prisma.groupMember.findUnique({ where: { groupId_userId: { groupId: req.params.id, userId: d.toId } } });
  if (!to || !to.active) throw new HttpError(400, "The receiver must be a current group member.");
  const s = await prisma.settlement.create({ data: { groupId: req.params.id, fromId: req.user.id, toId: d.toId, amount: d.amount, method: d.method, note: d.note }, include });
  res.status(201).json({ settlement: view(s) });
}));

function transition(action, who, next) {
  r.post(`/:sid/${action}`, wrap(async (req, res) => {
    const s = await prisma.settlement.findFirst({ where: { id: req.params.sid, groupId: req.params.id } });
    if (!s) throw new HttpError(404, "Payment not found.");
    if (req.user.id !== s[who]) throw new HttpError(403, who === "toId" ? "Only the person receiving the payment can do this." : "Only the person who reported the payment can cancel it.");
    // status guard in the WHERE makes this safe against double-clicks / races
    const { count } = await prisma.settlement.updateMany({ where: { id: s.id, status: "REPORTED" }, data: { status: next, resolvedAt: new Date() } });
    if (count === 0) throw new HttpError(409, "This payment has already been handled.");
    const fresh = await prisma.settlement.findUnique({ where: { id: s.id }, include });
    res.json({ settlement: view(fresh) });
  }));
}
transition("confirm", "toId", "CONFIRMED");
transition("reject", "toId", "REJECTED");
transition("cancel", "fromId", "CANCELLED");

export default r;
