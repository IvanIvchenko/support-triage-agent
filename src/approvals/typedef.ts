import type { ResumedReview, ReviewAnswer, ReviewRecord } from '../domain/index.js';

export interface ReviewResumer {
  resume(review: Pick<ReviewRecord, 'threadId'>, answer: ReviewAnswer): Promise<ResumedReview>;
  discard(review: Pick<ReviewRecord, 'threadId'>): Promise<void>;
}
