import { z } from 'zod';

const decisionKindSchema = z.enum(['approve', 'deny', 'escalate', 'refuse', 'info']);

export const llmUsageSchema = z.object({
  model: z.string(),
  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  attempts: z.number().int().positive(),
});
export type LlmUsage = z.infer<typeof llmUsageSchema>;

const traceEntrySchema = z.object({
  step: z.string(),
  tool: z.string().optional(),
  ok: z.boolean(),
  detail: z.string(),
  ms: z.number().optional(),
  llm: llmUsageSchema.optional(),
});
export type TraceEntry = z.infer<typeof traceEntrySchema>;

const handoffSchema = z.object({
  reasons: z.array(z.string()),
  policies: z.array(
    z.object({ id: z.string(), title: z.string(), text: z.string(), source: z.enum(['cited', 'suggested']) }),
  ),
  priorDenials: z
    .array(
      z.object({
        ticketId: z.string(),
        reviewer: z.string(),
        note: z.string().optional(),
        decidedAt: z.string(),
      }),
    )
    .optional(),
});
export type Handoff = z.infer<typeof handoffSchema>;

const reviewStatusSchema = z.object({
  status: z.enum(['pending', 'approved', 'denied']),
  reviewer: z.string().optional(),
  note: z.string().optional(),
});
export type ReviewStatus = z.infer<typeof reviewStatusSchema>;

export const resultSchema = z.object({
  ticketId: z.string(),
  decision: decisionKindSchema,
  refundAmount: z.number().nonnegative(),
  intent: z.string().nullable(),
  reasons: z.array(z.string()),
  policyCitations: z.array(z.string()),
  handoff: handoffSchema.nullable(),
  flags: z.array(z.string()),
  reply: z.string(),
  summary: z.string(),
  trace: z.array(traceEntrySchema),
  review: reviewStatusSchema.optional(),
  usage: z.object({
    llmCalls: z.number().int().nonnegative(),
    inputTokens: z.number().int().nonnegative(),
    outputTokens: z.number().int().nonnegative(),
    llmMs: z.number().nonnegative(),
  }),
});
export type Result = z.infer<typeof resultSchema>;
