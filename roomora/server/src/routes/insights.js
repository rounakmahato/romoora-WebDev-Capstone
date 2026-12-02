import { Router } from "express";
import { prisma } from "../db.js";
import { wrap } from "../lib/http.js";
import { requireAuth, requireMember } from "../middleware.js";

const r = Router({ mergeParams: true });
r.use(requireAuth, requireMember);

const monthKey = (d) => d.toISOString().slice(0, 7);
const fmtINR = (paise) => `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

function detectAnomalies(expenses, currentMonth) {
  const byCat = {};
  for (const e of expenses) {
    if (monthKey(e.date) === currentMonth) continue;
    (byCat[e.category] ||= []).push(e.amount);
  }
  const anomalies = [];
  for (const e of expenses) {
    if (monthKey(e.date) !== currentMonth) continue;
    const hist = byCat[e.category] || [];
    if (hist.length < 2) continue;
    const mean = hist.reduce((a, b) => a + b, 0) / hist.length;
    const variance = hist.reduce((a, b) => a + (b - mean) ** 2, 0) / hist.length;
    const std = Math.sqrt(variance);
    const zScore = std > 0 ? (e.amount - mean) / std : 0;
    if (zScore > 1.8 || (mean > 0 && e.amount > mean * 1.5)) {
      anomalies.push({
        id: e.id,
        title: e.title,
        category: e.category,
        amount: e.amount,
        date: e.date.toISOString().slice(0, 10),
        categoryAverage: Math.round(mean),
        reason: std > 0 && zScore > 1.8
          ? `${zScore.toFixed(1)}σ above your ${e.category} average (${fmtINR(mean)})`
          : `${((e.amount / mean - 1) * 100).toFixed(0)}% higher than your ${e.category} average (${fmtINR(mean)})`,
      });
    }
  }
  return anomalies.sort((a, b) => b.amount - a.amount);
}

function predictNextMonth(monthlyTotals, currentMonth, bills) {
  const pastMonths = Object.entries(monthlyTotals)
    .filter(([m]) => m < currentMonth)
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, 3)
    .map(([, v]) => v);

  let predictedVariable = 0;
  if (pastMonths.length > 0) {
    const weights = [0.5, 0.3, 0.2].slice(0, pastMonths.length);
    const wSum = weights.reduce((a, b) => a + b, 0);
    predictedVariable = Math.round(
      pastMonths.reduce((acc, val, i) => acc + val * (weights[i] / wSum), 0)
    );
  } else {
    predictedVariable = monthlyTotals[currentMonth] || 0;
  }

  const recurringTotal = bills
    .filter((b) => b.active && b.frequency === "MONTHLY")
    .reduce((a, b) => a + b.amount, 0);

  return {
    predictedTotal: predictedVariable + recurringTotal,
    predictedVariable,
    recurringTotal,
    confidence: pastMonths.length >= 3 ? "High" : pastMonths.length >= 1 ? "Medium" : "Low",
  };
}

function analyzePatterns(expenses, currentMonth, prevMonth) {
  const current = expenses.filter((e) => monthKey(e.date) === currentMonth);
  const previous = expenses.filter((e) => monthKey(e.date) === prevMonth);

  const curTotal = current.reduce((a, b) => a + b.amount, 0);
  const prevTotal = previous.reduce((a, b) => a + b.amount, 0);
  const momChangePct = prevTotal > 0 ? Math.round(((curTotal - prevTotal) / prevTotal) * 100) : null;

  const catTotals = {};
  let weekendSpend = 0;
  for (const e of current) {
    catTotals[e.category] = (catTotals[e.category] || 0) + e.amount;
    const day = e.date.getUTCDay();
    if (day === 0 || day === 6) weekendSpend += e.amount;
  }

  const topCategories = Object.entries(catTotals)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 4)
    .map(([category, amount]) => ({
      category,
      amount,
      sharePct: curTotal > 0 ? Math.round((amount / curTotal) * 100) : 0,
    }));

  const weekendPct = curTotal > 0 ? Math.round((weekendSpend / curTotal) * 100) : 0;

  return { curTotal, prevTotal, momChangePct, topCategories, weekendPct };
}

async function generateSummaryText(patterns, anomalies, forecast, currentMonth) {
  const { curTotal, momChangePct, topCategories, weekendPct } = patterns;
  const top = topCategories[0];
  const fallback = curTotal === 0
    ? `No expenses recorded yet for ${currentMonth}. Based on your history and recurring bills, next month's estimated spend is ${fmtINR(forecast.predictedTotal)}.`
    : `In ${currentMonth}, your group spent ${fmtINR(curTotal)}${
        momChangePct !== null ? ` (${momChangePct >= 0 ? "+" : ""}${momChangePct}% vs last month)` : ""
      }. ${top ? `${top.category} led spending at ${top.sharePct}% (${fmtINR(top.amount)}). ` : ""}${
        weekendPct >= 45 ? `${weekendPct}% of spending occurred on weekends. ` : ""
      }${
        anomalies.length > 0
          ? `Flagged ${anomalies.length} unusual expense${anomalies.length > 1 ? "s" : ""} (top: ${anomalies[0].title} at ${fmtINR(anomalies[0].amount)}). `
          : "No unusual spending spikes detected. "
      }Next month's shared expenses are projected at ${fmtINR(forecast.predictedTotal)}.`;

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || curTotal === 0) return fallback;

  try {
    const resp = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        max_tokens: 160,
        messages: [
          { role: "system", content: "You are a concise personal finance assistant. Summarize the group's monthly spending in 2-3 clear sentences." },
          { role: "user", content: JSON.stringify({ currentMonth, patterns, anomalies, forecast }) },
        ],
      }),
    });
    if (!resp.ok) return fallback;
    const data = await resp.json();
    return data.choices?.[0]?.message?.content?.trim() || fallback;
  } catch {
    return fallback;
  }
}

r.get("/", wrap(async (req, res) => {
  const [expenses, bills] = await Promise.all([
    prisma.expense.findMany({ where: { groupId: req.params.id }, orderBy: { date: "asc" } }),
    prisma.recurringBill.findMany({ where: { groupId: req.params.id, active: true } }),
  ]);

  const now = new Date();
  const currentMonth = monthKey(now);
  const prevDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const prevMonth = monthKey(prevDate);

  const monthlyTotals = {};
  for (const e of expenses) {
    const m = monthKey(e.date);
    monthlyTotals[m] = (monthlyTotals[m] || 0) + e.amount;
  }

  const anomalies = detectAnomalies(expenses, currentMonth);
  const forecast = predictNextMonth(monthlyTotals, currentMonth, bills);
  const patterns = analyzePatterns(expenses, currentMonth, prevMonth);
  const summary = await generateSummaryText(patterns, anomalies, forecast, currentMonth);

  res.json({ currentMonth, summary, forecast, anomalies, patterns });
}));

export default r;
