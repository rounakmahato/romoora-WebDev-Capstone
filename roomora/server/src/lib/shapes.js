import { z } from "./http.js";

export const CATEGORIES = ["Rent", "Electricity", "Groceries", "Internet", "Water", "Food", "Transport", "Maintenance", "Other"];
export const paise = z.number().int("Amount must be in whole paise").positive("Amount must be greater than zero").max(1_000_000_000);
export const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date").refine((s) => !Number.isNaN(Date.parse(s)), "Use a valid date");
export const toDate = (s) => new Date(`${s}T00:00:00.000Z`);
