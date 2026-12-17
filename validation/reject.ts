import { z } from "zod";
export const reasonSchema=z.object({
    reason: z.string().min(10,"reason cannot be less than 10 characters")
}).strict();