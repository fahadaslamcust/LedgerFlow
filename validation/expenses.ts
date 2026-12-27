import { z } from "zod";

export const expenseListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  status: z.string().optional(),
  category: z.string().optional(),
  department: z.string().optional(),
  search: z.string().optional(),
  currency: z.string().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  sortBy: z.enum(["expenseDate", "createdAt", "amountCents"]).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type ExpenseListQuery = z.infer<typeof expenseListQuerySchema>;

export function parseExpenseListQuery(url: URL) {
  const params = Object.fromEntries(url.searchParams.entries());
  return expenseListQuerySchema.safeParse(params);
}
