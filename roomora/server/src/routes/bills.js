import { Router } from "express";
import { prisma } from "../db.js";
import { HttpError, wrap, parse, z } from "../lib/http.js";
import { requireAuth, requireMember } from "../middleware.js";
import { computeSplit, addInterval } from "../lib/money.js";
import { paise, day, toDate } from "../lib/shapes.js";

const r = Router({ mergeParams: true });
r.use(requireAuth, requireMember);

const BILL_CATEGORIES = ["Rent", "Electricity", "Internet", "Water", "Maintenance"];
const view = (b, names) => ({ id: b.id, title: b.title, amount: b.amount, category: b.category, paidById: b.paidById, paidByName: names[b.paidById] || "Former member", frequency: b.frequency, nextDue: b.nextDue.toISOString().slice(0, 10) });

async function nameMap(groupId) {
  const ms = await prisma.groupMember.findMany({ where: { groupId }, include: { user: true } });
  return Object.fromEntries(ms.map((m) => [m.userId, m.user.name]));
}

r.get("/", wrap(async (req, res) => {
  const [bills, names] = await Promise.all([
    prisma.recurringBill.findMany({ where: { groupId: req.params.id, active: true }, orderBy: { nextDue: "asc" } }),
    nameMap(req.params.id),
  ]);
  res.json({ bills: bills.map((b) => view(b, names)) });
}));

r.post("/", wrap(async (req, res) => {
  const d = parse(z.object({
    title: z.string().trim().min(1).max(60), amount: paise, category: z.enum(BILL_CATEGORIES),
    paidById: z.string(), frequency: z.enum(["WEEKLY", "MONTHLY", "QUARTERLY", "YEARLY"]), nextDue: day,
  }), req.body);
  const payer = await prisma.groupMember.findUnique({ where: { groupId_userId: { groupId: req.params.id, userId: d.paidById } } });
  if (!payer?.active) throw new HttpError(400, "The payer must be a current group member.");
  const b = await prisma.recurringBill.create({ data: { ...d, nextDue: toDate(d.nextDue), groupId: req.params.id } });
  res.status(201).json({ bill: view(b, await nameMap(req.params.id)) });
}));

// Manual generation. The guarded updateMany on nextDue means a double-click can't create the same bill twice.
r.post("/:bid/generate", wrap(async (req, res) => {
  const bill = await prisma.recurringBill.findFirst({ where: { id: req.params.bid, groupId: req.params.id, active: true } });
  if (!bill) throw new HttpError(404, "Bill not found.");
  const members = await prisma.groupMember.findMany({ where: { groupId: req.params.id, active: true } });
  if (!members.some((m) => m.userId === bill.paidById)) throw new HttpError(400, "The payer has left the group. Delete this bill and create a new one.");
  const splits = computeSplit(bill.amount, "EQUAL", members.map((m) => ({ userId: m.userId })));
  const expense = await prisma.$transaction(async (tx) => {
    const { count } = await tx.recurringBill.updateMany({ where: { id: bill.id, nextDue: bill.nextDue }, data: { nextDue: addInterval(bill.nextDue, bill.frequency) } });
    if (count === 0) throw new HttpError(409, "This bill was just generated. Refresh to see the next due date.");
    return tx.expense.create({ data: { groupId: bill.groupId, title: bill.title, amount: bill.amount, category: bill.category, date: bill.nextDue, paidById: bill.paidById, createdById: req.user.id, splits: { create: splits } } });
  });
  res.status(201).json({ expenseId: expense.id });
}));

r.delete("/:bid", wrap(async (req, res) => {
  const { count } = await prisma.recurringBill.updateMany({ where: { id: req.params.bid, groupId: req.params.id }, data: { active: false } });
  if (!count) throw new HttpError(404, "Bill not found.");
  res.json({ ok: true });
}));

export default r;
