import type { Result } from '../domain/index.js';

export interface TicketRunner {
  run(raw: unknown, options?: { reviewId?: string }): Promise<Result>;
}

export interface TicketsOptions {
  reviewsEnabled: boolean;
}
