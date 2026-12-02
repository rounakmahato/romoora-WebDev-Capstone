import { Router } from "express";
import bcrypt from "bcryptjs";
import { prisma } from "../db.js";
import { HttpError, wrap, parse, z } from "../lib/http.js";
import { COOKIE, signToken, requireAuth } from "../middleware.js";

const r = Router();
const cookieOpts = { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 7 * 864e5 };
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, upiId: u.upiId });

const upi = z.string().trim().regex(/^[\w.\-]{2,256}@[a-zA-Z]{2,64}$/, "Enter a valid UPI ID like name@bank");

r.post("/signup", wrap(async (req, res) => {
  const d = parse(z.object({
    name: z.string().trim().min(2).max(60),
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(8, "Password must be at least 8 characters").max(100),
  }), req.body);
  if (await prisma.user.findUnique({ where: { email: d.email } })) throw new HttpError(409, "An account with this email already exists.");
  const user = await prisma.user.create({ data: { name: d.name, email: d.email, passwordHash: await bcrypt.hash(d.password, 10) } });
  res.cookie(COOKIE, signToken(user.id), cookieOpts).status(201).json({ user: publicUser(user) });
}));

r.post("/login", wrap(async (req, res) => {
  const d = parse(z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) }), req.body);
  const user = await prisma.user.findUnique({ where: { email: d.email } });
  if (!user || !(await bcrypt.compare(d.password, user.passwordHash))) throw new HttpError(401, "Incorrect email or password.");
  res.cookie(COOKIE, signToken(user.id), cookieOpts).json({ user: publicUser(user) });
}));

r.post("/logout", (_req, res) => res.clearCookie(COOKIE, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" }).json({ ok: true }));

r.get("/me", requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

r.patch("/me", requireAuth, wrap(async (req, res) => {
  const d = parse(z.object({
    name: z.string().trim().min(2).max(60).optional(),
    upiId: z.union([upi, z.literal("")]).optional(),
  }), req.body);
  const user = await prisma.user.update({
    where: { id: req.user.id },
    data: { ...(d.name && { name: d.name }), ...(d.upiId !== undefined && { upiId: d.upiId || null }) },
  });
  res.json({ user: publicUser(user) });
}));

export default r;
