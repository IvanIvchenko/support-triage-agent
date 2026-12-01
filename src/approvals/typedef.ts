import { z } from 'zod';

import { resultSchema, type ResumedReview, type ReviewAnswer, type ReviewRecord } from '../domain/index.js';

export interface ReviewResumer {
  resume(review: Pick<ReviewRecord, 'threadId'>, answer: ReviewAnswer): Promise<ResumedReview>;
  discard(review: Pick<ReviewRecord, 'threadId'>): Promise<void>;
}

export const pendingReviewsResponseSchema = z.object({
  reviews: z.array(
    z.object({
      reviewId: z.string(),
      ticketId: z.string(),
      summary: z.string(),
      createdAt: z.iso.datetime(),
      priorDenials: z.number().int().nonnegative(),
    }),
  ),
});

export const reviewResponseSchema = z.object({
  reviewId: z.string(),
  ticketId: z.string(),
  status: z.enum(['pending', 'deciding', 'resolved']),
  escalation: resultSchema,
});
