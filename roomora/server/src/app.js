import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import { errorHandler } from "./lib/http.js";
import auth from "./routes/auth.js";
import groups from "./routes/groups.js";
import expenses from "./routes/expenses.js";
import settlements from "./routes/settlements.js";
import bills from "./routes/bills.js";
import summary from "./routes/summary.js";
import insights from "./routes/insights.js";

// Tiny in-memory rate limiter for login/signup (per IP). Use a shared store if you run multiple servers.
const hits = new Map();
function authLimiter(req, res, next) {
  if (req.method !== "POST") return next();
  const now = Date.now(), key = req.ip;
  const recent = (hits.get(key) || []).filter((t) => now - t < 60_000);
  if (recent.length >= 30) return res.status(429).json({ error: "Too many attempts. Please wait a minute and try again." });
  recent.push(now); hits.set(key, recent);
  next();
}

export function createApp() {
  const app = express();
  app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173", credentials: true }));
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());
  app.get("/api/health", (_req, res) => res.json({ ok: true }));
  app.use("/api/auth", authLimiter, auth);
  app.use("/api/groups", groups);
  app.use("/api/groups/:id/expenses", expenses);
  app.use("/api/groups/:id/settlements", settlements);
  app.use("/api/groups/:id/bills", bills);
  app.use("/api/groups/:id/summary", summary);
  app.use("/api/groups/:id/insights", insights);
  app.use("/api", (_req, res) => res.status(404).json({ error: "Not found." }));
  app.use(errorHandler);
  return app;
}
