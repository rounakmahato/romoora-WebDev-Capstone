import { prisma } from "../db.js";
import { computeNet, suggestTransfers } from "./money.js";

export async function loadBalances(groupId) {
  const [expenses, settlements] = await Promise.all([
    prisma.expense.findMany({ where: { groupId }, include: { splits: true } }),
    prisma.settlement.findMany({ where: { groupId, status: "CONFIRMED" } }),
  ]);
  const net = computeNet(expenses, settlements);
  return { expenses, settlements, net, transfers: suggestTransfers(net) };
}
