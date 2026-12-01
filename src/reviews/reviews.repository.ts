import type { ReviewRow } from './typedef.js';
import { TABLE } from '../db/constants.js';
import type { Database } from '../db/typedef.js';
import type { NewReview, Result, ReviewAnswer } from '../domain/index.js';

const MAX_PRIOR_DENIALS = 5;

export class ReviewsRepository {
  public constructor(private readonly database: Database) {}

  public async insertPending(review: NewReview): Promise<string | undefined> {
    return this.database.transaction(async (trx) => {
      const replaced = await trx<ReviewRow>(TABLE.PENDING_REVIEWS)
        .where({ review_id: review.reviewId, status: 'pending' })
        .first('thread_id');
      await trx(TABLE.PENDING_REVIEWS)
        .where({ review_id: review.reviewId })
        .whereIn('status', ['pending', 'resolved'])
        .del();
      await trx(TABLE.PENDING_REVIEWS).insert({
        review_id: review.reviewId,
        ticket_id: review.ticketId,
        order_id: review.orderId,
        thread_id: review.threadId,
        status: 'pending',
        request_json: JSON.stringify(review.request),
      });
      return replaced?.thread_id;
    });
  }

  public async listPending(): Promise<ReviewRow[]> {
    return this.database<ReviewRow>(TABLE.PENDING_REVIEWS)
      .where({ status: 'pending' })
      .orderBy('created_at', 'asc')
      .select('review_id', 'ticket_id', 'created_at', 'request_json');
  }

  public async findById(reviewId: string): Promise<ReviewRow | undefined> {
    return this.database<ReviewRow>(TABLE.PENDING_REVIEWS).where({ review_id: reviewId }).first();
  }

  public async deniedFor(orderId: string, exceptReviewId: string): Promise<ReviewRow[]> {
    return this.database<ReviewRow>(TABLE.PENDING_REVIEWS)
      .where({ order_id: orderId, status: 'resolved', decision: 'deny' })
      .whereNot({ review_id: exceptReviewId })
      .orderBy('resolved_at', 'desc')
      .limit(MAX_PRIOR_DENIALS)
      .select('ticket_id', 'reviewer', 'note', 'resolved_at');
  }

  public async begin(reviewId: string): Promise<ReviewRow | undefined> {
    const updated = await this.database(TABLE.PENDING_REVIEWS)
      .where({ review_id: reviewId, status: 'pending' })
      .update({ status: 'deciding' });
    return updated === 1 ? this.findById(reviewId) : undefined;
  }

  public async release(reviewId: string): Promise<void> {
    await this.database(TABLE.PENDING_REVIEWS)
      .where({ review_id: reviewId, status: 'deciding' })
      .update({ status: 'pending' });
  }

  public async resolve(reviewId: string, answer: ReviewAnswer, result: Result): Promise<void> {
    await this.database(TABLE.PENDING_REVIEWS)
      .where({ review_id: reviewId, status: 'deciding' })
      .update({
        status: 'resolved',
        resolved_at: this.database.fn.now(),
        final_json: JSON.stringify(result),
        decision: answer.action,
        reviewer: answer.reviewer,
        note: answer.note ?? null,
      });
  }

  public async recover(): Promise<number> {
    return this.database(TABLE.PENDING_REVIEWS).where({ status: 'deciding' }).update({ status: 'pending' });
  }
}
