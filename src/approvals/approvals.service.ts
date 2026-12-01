import type { ReviewResumer } from './typedef.js';
import {
  reviewAnswerSchema,
  type Result,
  type ReviewAnswer,
  type ReviewRecord,
  type ReviewStore,
  type ReviewSummary,
} from '../domain/index.js';
import { BusinessLogicError } from '../shared/errors/business-logic-error.js';
import { ErrorCodes } from '../shared/errors/error-codes.js';
import { Logger } from '../shared/logger/logger.js';

export class ApprovalsService {
  private readonly logger = new Logger(ApprovalsService.name);

  public constructor(
    private readonly reviews: ReviewStore,
    private readonly agent: ReviewResumer,
  ) {}

  public async pending(): Promise<ReviewSummary[]> {
    return this.reviews.list();
  }

  public async get(reviewId: string): Promise<ReviewRecord> {
    const review = await this.reviews.find(reviewId);
    if (!review) throw this.notFound(reviewId);
    return review;
  }

  public async decide(reviewId: string, raw: unknown): Promise<Result> {
    const answer = reviewAnswerSchema.safeParse(raw);
    if (!answer.success) {
      throw new BusinessLogicError(
        `Invalid review answer: ${answer.error.issues.map((issue) => `${issue.path.join('.')} ${issue.message}`).join('; ')}`,
        ErrorCodes.INVALID_REQUEST,
      );
    }

    const review = await this.reviews.begin(reviewId);
    if (!review) {
      if (await this.reviews.find(reviewId)) {
        throw new BusinessLogicError(`Review ${reviewId} is not waiting for an answer.`, ErrorCodes.REVIEW_NOT_PENDING);
      }
      throw this.notFound(reviewId);
    }

    let result: Result;
    let applied: ReviewAnswer;
    let consumed: boolean;
    try {
      ({ result, consumed } = await this.agent.resume(review, answer.data));
      applied = this.appliedAnswer(result, answer.data);
      await this.reviews.resolve(reviewId, applied, result);
    } catch (error) {
      await this.reviews.release(reviewId);
      throw error;
    }
    await this.forget(review);

    if (!consumed) {
      const agrees = applied.action === answer.data.action ? ', which says the same as yours' : '';
      throw new BusinessLogicError(
        `Your answer was not used: an earlier answer from ${applied.reviewer} (${applied.action}) had already been applied${agrees}.`,
        ErrorCodes.REVIEW_ALREADY_ANSWERED,
      );
    }
    return result;
  }

  private appliedAnswer(result: Result, given: ReviewAnswer): ReviewAnswer {
    if (!result.review || result.review.status === 'pending') return given;
    return {
      action: result.review.status === 'approved' ? 'approve' : 'deny',
      reviewer: result.review.reviewer ?? given.reviewer,
      note: result.review.note,
    };
  }

  private async forget(review: ReviewRecord): Promise<void> {
    try {
      await this.agent.discard(review);
    } catch (error) {
      this.logger.warn('could not delete the saved run of an answered review', {
        reviewId: review.reviewId,
        err: String(error),
      });
    }
  }

  private notFound(reviewId: string): BusinessLogicError {
    return new BusinessLogicError(`Review ${reviewId} does not exist.`, ErrorCodes.REVIEW_NOT_FOUND);
  }
}
