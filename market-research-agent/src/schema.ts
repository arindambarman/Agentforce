import { z } from "zod";

// The only client-derived data this agent accepts: a ticker and a portfolio weight.
// `.strict()` rejects any other field, so a name, account number or balance cannot be passed in.
export const positionSchema = z
  .object({
    ticker: z
      .string()
      .regex(/^[A-Za-z][A-Za-z0-9.\-]{0,9}$/, "ticker must be 1-10 letters, digits, '.' or '-'")
      .transform((ticker) => ticker.toUpperCase()),
    weight: z.number().gt(0).max(1).describe("Portfolio weight as a fraction, e.g. 0.082 for 8.2%"),
  })
  .strict();

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "use YYYY-MM-DD")
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), "not a valid date");

export const briefInputShape = {
  request_id: z
    .string()
    .regex(/^[A-Za-z0-9._-]{1,64}$/, "request_id may contain letters, digits, '.', '_' and '-' only")
    .optional()
    .describe("Caller's correlation ID. Generated if omitted."),
  skill: z.literal("portfolio_market_brief").optional(),
  as_of: isoDate.describe("Date the brief is as of, YYYY-MM-DD"),
  window_days: z.number().int().min(1).max(90).default(30),
  positions: z.array(positionSchema).min(1).max(50),
  max_items: z.number().int().min(1).max(10).default(5).describe("Maximum number of highlights to return"),
};

export const briefInputSchema = z.object(briefInputShape);

export type BriefRequest = z.infer<typeof briefInputSchema>;
export type Position = z.infer<typeof positionSchema>;
