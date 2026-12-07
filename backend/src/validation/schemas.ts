import { z } from "zod";

export const AskRequestSchema = z.object({
  question: z.string().trim().min(1, "Question cannot be empty.").max(500, "Question is too long."),
});

export const MonthsBackParamsSchema = z.object({
  monthsBack: z.coerce.number().int().min(1).max(24).default(12),
});

export const TopCustomersParamsSchema = z.object({
  topN: z.coerce.number().int().min(1).max(20).default(5),
  segment: z.enum(["retail", "SME"]).optional(),
});

export type MonthsBackParams = z.infer<typeof MonthsBackParamsSchema>;
export type TopCustomersParams = z.infer<typeof TopCustomersParamsSchema>;
