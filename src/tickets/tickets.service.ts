import { reviewKeyOf } from './review-key.util.js';
import type { TicketRunner, TicketsOptions } from './typedef.js';
import type { Result } from '../domain/index.js';

export class TicketsService {
  public constructor(
    private readonly agent: TicketRunner,
    private readonly options: TicketsOptions,
  ) {}

  public async process(raw: unknown): Promise<Result> {
    const reviewId = this.options.reviewsEnabled ? reviewKeyOf(raw) : undefined;
    return this.agent.run(raw, { reviewId });
  }
}
