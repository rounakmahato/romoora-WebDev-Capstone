import { Router } from "express";
import crypto from "node:crypto";
import { prisma } from "../db.js";
import { HttpError, wrap, parse, z } from "../lib/http.js";
import { requireAuth, requireMember } from "../middleware.js";
import { loadBalances } from "../lib/balances.js";

const r = Router();
r.use(requireAuth);

const code = () => crypto.randomBytes(5).toString("hex").toUpperCase(); // 10 chars, unguessable
const memberView = (m) => ({ userId: m.userId, name: m.user.name, upiId: m.user.upiId, role: m.role, active: m.active });

r.get("/", wrap(async (req, res) => {
  const rows = await prisma.groupMember.findMany({
    where: { userId: req.user.id, active: true },
    include: { group: { include: { _count: { select: { members: { where: { active: true } } } } } } },
    orderBy: { joinedAt: "asc" },
  });
  res.json({ groups: rows.map((m) => ({ id: m.group.id, name: m.group.name, description: m.group.description, type: m.group.type, role: m.role, memberCount: m.group._count.members })) });
}));

r.post("/", wrap(async (req, res) => {
  const d = parse(z.object({
    name: z.string().trim().min(2).max(60),
    description: z.string().trim().max(200).optional(),
    type: z.enum(["FLAT", "HOSTEL", "ROOMMATES", "PG"]).default("FLAT"),
  }), req.body);
  const group = await prisma.group.create({
    data: { ...d, inviteCode: code(), members: { create: { userId: req.user.id, role: "OWNER" } } },
  });
  res.status(201).json({ group: { id: group.id } });
}));

r.post("/join", wrap(async (req, res) => {
  const { code: c } = parse(z.object({ code: z.string().trim().min(4).max(20) }), req.body);
  const group = await prisma.group.findUnique({ where: { inviteCode: c.toUpperCase() } });
  if (!group) throw new HttpError(404, "That invite code isn't valid. Check it and try again.");
  await prisma.groupMember.upsert({
    where: { groupId_userId: { groupId: group.id, userId: req.user.id } },
    create: { groupId: group.id, userId: req.user.id },
    update: { active: true },
  });
  res.json({ group: { id: group.id } });
}));

r.get("/:id", requireMember, wrap(async (req, res) => {
  const group = await prisma.group.findUnique({
    where: { id: req.params.id },
    include: { members: { include: { user: true }, orderBy: { joinedAt: "asc" } } },
  });
  res.json({
    group: { id: group.id, name: group.name, description: group.description, type: group.type, createdAt: group.createdAt },
    myRole: req.membership.role,
    inviteCode: group.inviteCode,
    members: group.members.filter((m) => m.active).map(memberView),
  });
}));

r.post("/:id/regenerate-invite", requireMember, wrap(async (req, res) => {
  if (req.membership.role !== "OWNER") throw new HttpError(403, "Only the group owner can change the invite code.");
  const g = await prisma.group.update({ where: { id: req.params.id }, data: { inviteCode: code() } });
  res.json({ inviteCode: g.inviteCode });
}));

// Leave (self) or remove (owner). History is preserved; members are only deactivated, and only when settled up.
r.delete("/:id/members/:userId", requireMember, wrap(async (req, res) => {
  const target = req.params.userId;
  const self = target === req.user.id;
  if (!self && req.membership.role !== "OWNER") throw new HttpError(403, "Only the group owner can remove members.");
  const tm = await prisma.groupMember.findUnique({ where: { groupId_userId: { groupId: req.params.id, userId: target } } });
  if (!tm || !tm.active) throw new HttpError(404, "Member not found.");
  if (tm.role === "OWNER") throw new HttpError(400, "The owner can't leave the group. Remove the other members or create a new group.");
  const { net } = await loadBalances(req.params.id);
  if ((net[target] || 0) !== 0) throw new HttpError(400, "This member still has an unsettled balance. Settle up first, then try again.");
  await prisma.groupMember.update({ where: { id: tm.id }, data: { active: false } });
  res.json({ ok: true });
}));

export default r;
