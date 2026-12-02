import { Router } from "express";
import { prisma } from "../db.js";
import { HttpError, wrap, parse, z } from "../lib/http.js";
import { requireAuth, requireMember } from "../middleware.js";
import { computeSplit } from "../lib/money.js";
import { CATEGORIES, paise, day, toDate } from "../lib/shapes.js";

const r = Router({ mergeParams: true });
r.use(requireAuth, requireMember);

const body = z.object({
  title: z.string().trim().min(1, "Give the expense a title").max(80),
  amount: paise,
  category: z.enum(CATEGORIES),
  date: day,
  paidById: z.string().min(1).nullable().optional().transform((v) => v || null),
  splitType: z.enum(["EQUAL", "EXACT", "PERCENT", "SHARES"]).default("EQUAL"),
  participants: z.array(z.object({ userId: z.string(), value: z.number().int().nonnegative().default(1) })).min(1, "Select at least one participant"),
});

async function buildSplits(groupId, d) {
  const active = await prisma.groupMember.findMany({ where: { groupId, active: true }, select: { userId: true } });
  const ok = new Set(active.map((m) => m.userId));
  if (d.paidById && !ok.has(d.paidById)) throw new HttpError(400, "The payer must be a current group member.");
  if (d.participants.some((p) => !ok.has(p.userId))) throw new HttpError(400, "All participants must be current group members.");
  try { return computeSplit(d.amount, d.splitType, d.participants); }
  catch (e) { throw new HttpError(400, e.message); }
}

const view = (e, me, role) => ({
  id: e.id, title: e.title, amount: e.amount, category: e.category,
  date: e.date.toISOString().slice(0, 10),
  paidById: e.paidById, paidByName: e.paidBy ? e.paidBy.name : "General (Shared)",
  splits: e.splits.map((s) => ({ id: s.id, userId: s.userId, name: s.user.name, share: s.share, status: s.status, paidAt: s.paidAt })),
  canEdit: e.createdById === me || role === "OWNER",
});
const include = { paidBy: true, splits: { include: { user: true } } };

r.get("/", wrap(async (req, res) => {
  const q = parse(z.object({ category: z.enum(CATEGORIES).optional(), from: day.optional(), to: day.optional() }), req.query);
  const rows = await prisma.expense.findMany({
    where: {
      groupId: req.params.id,
      ...(q.category && { category: q.category }),
      ...((q.from || q.to) && { date: { ...(q.from && { gte: toDate(q.from) }), ...(q.to && { lte: toDate(q.to) }) } }),
    },
    include, orderBy: [{ date: "desc" }, { createdAt: "desc" }],
  });
  res.json({ expenses: rows.map((e) => view(e, req.user.id, req.membership.role)) });
}));

r.post("/", wrap(async (req, res) => {
  const d = parse(body, req.body);
  const splits = await buildSplits(req.params.id, d);
  const e = await prisma.expense.create({
    data: { groupId: req.params.id, title: d.title, amount: d.amount, category: d.category, date: toDate(d.date), paidById: d.paidById, createdById: req.user.id, splits: { create: splits } },
    include,
  });
  res.status(201).json({ expense: view(e, req.user.id, req.membership.role) });
}));

async function loadOwned(req) {
  const e = await prisma.expense.findFirst({ where: { id: req.params.eid, groupId: req.params.id } });
  if (!e) throw new HttpError(404, "Expense not found.");
  if (e.createdById !== req.user.id && req.membership.role !== "OWNER") throw new HttpError(403, "Only the person who added this expense or the group owner can change it.");
  return e;
}

r.put("/:eid", wrap(async (req, res) => {
  await loadOwned(req);
  const d = parse(body, req.body);
  const splits = await buildSplits(req.params.id, d);
  const e = await prisma.$transaction(async (tx) => {
    await tx.expenseSplit.deleteMany({ where: { expenseId: req.params.eid } });
    return tx.expense.update({
      where: { id: req.params.eid },
      data: { title: d.title, amount: d.amount, category: d.category, date: toDate(d.date), paidById: d.paidById, splits: { create: splits } },
      include,
    });
  });
  res.json({ expense: view(e, req.user.id, req.membership.role) });
}));

r.delete("/:eid", wrap(async (req, res) => {
  await loadOwned(req);
  await prisma.expense.delete({ where: { id: req.params.eid } });
  res.json({ ok: true });
}));


r.patch("/:eid/splits/:sid", wrap(async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(["PENDING", "PAID"]) }), req.body);
  const split = await prisma.expenseSplit.findFirst({
    where: { id: req.params.sid, expenseId: req.params.eid, expense: { groupId: req.params.id } },
  });
  if (!split) throw new HttpError(404, "Split not found.");
  const updated = await prisma.expenseSplit.update({
    where: { id: split.id },
    data: { status, paidAt: status === "PAID" ? new Date() : null },
    include: { user: true },
  });
  res.json({ split: { id: updated.id, userId: updated.userId, name: updated.user.name, share: updated.share, status: updated.status, paidAt: updated.paidAt } });
}));

export default r;
