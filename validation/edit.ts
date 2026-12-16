import { z } from "zod";
import { createExpenseSchema } from "./create";
export const expenseIdSchema = z.coerce.number().int().positive();
export const updateExpenseSchema = createExpenseSchema
  .partial()
  .refine((body) => Object.values(body).some((v) => v !== undefined), {
    message: "At least one field must be provided"
  });
export type UpdateExpenseInput = z.infer<typeof updateExpenseSchema>;