import { z } from "zod";

export const SUPPORTED_CURRENCIES = ["USD", "EUR", "GBP"] as const;

export const FX_RATES: Record<(typeof SUPPORTED_CURRENCIES)[number], number> = {
  USD: 1.0,
  EUR: 1.08,
  GBP: 1.27
};

export const CATEGORIES = [
  "TRAVEL",
  "MEALS",
  "SOFTWARE",
  "EQUIPMENT",
  "OFFICE",
  "OTHER"
] as const;

export const createExpenseSchema = z.object({
    amount_cents: z
      .number()
      .int("amount_cents must be an integer")
      .positive("amount_cents must be greater than 0")
      .max(10_000_000, "amount_cents must not exceed 10,000,000"),
    currency: z.enum(SUPPORTED_CURRENCIES),
    expense_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/,"expense_date must be in YYYY-MM-DD format")
      .refine(
        (val) => {
          const date = new Date(`${val}T00:00:00Z`);
          if (Number.isNaN(date.getTime())) return false;
          const now = new Date();
          const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
          if (date.getTime() > todayUtc.getTime()) return false;
          const oneYearAgo = new Date(todayUtc);
          oneYearAgo.setUTCDate(oneYearAgo.getUTCDate() - 365);
          if (date.getTime() < oneYearAgo.getTime()) return false;
          return true;
        },
        {
          message:
            "expense_date must not be in the future and must not be older than 365 days",
        }
      ),
    category: z.enum(CATEGORIES),
    vendor: z
      .string()
      .trim()
      .min(2, "vendor must be at least 2 characters")
      .max(100, "vendor must be at most 100 characters"),
    description: z
      .string()
      .trim()
      .min(5, "description must be at least 5 characters")
      .max(500, "description must be at most 500 characters"),
    status: z.enum(["REIMBURSED","APPROVED","SUBMITTED","DRAFT","REJECTED"])
  }).strict();

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;

export function calculateUsdEquivalentCents(
  amountCents: number,
  currency: (typeof SUPPORTED_CURRENCIES)[number]
): number {
  const rate = FX_RATES[currency];
  return Math.round(amountCents * rate);
}