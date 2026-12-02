import jwt from "jsonwebtoken";
import { prisma } from "./db.js";
import { HttpError, wrap } from "./lib/http.js";

export const COOKIE = "roomora_token";

export function signToken(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

export const requireAuth = wrap(async (req, _res, next) => {
  const token = req.cookies?.[COOKIE];
  if (!token) throw new HttpError(401, "Please log in to continue.");
  let payload;
  try { payload = jwt.verify(token, process.env.JWT_SECRET); }
  catch { throw new HttpError(401, "Your session has expired. Please log in again."); }
  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user) throw new HttpError(401, "Account not found.");
  req.user = user;
  next();
});

/** Loads :id group membership. Non-members get 404 so group ids can't be probed. */
export const requireMember = wrap(async (req, _res, next) => {
  const m = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: req.params.id, userId: req.user.id } },
  });
  if (!m || !m.active) throw new HttpError(404, "Group not found.");
  req.membership = m;
  next();
});
