import { setTimeout as delay } from 'node:timers/promises';

export interface RetryOptions {
  retries: number;
  baseMs?: number;
  shouldRetry?: (error: unknown) => boolean;
  onRetry?: (error: unknown, attempt: number) => void;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
}

const DEFAULT_BASE_MS = 200;

export async function withRetry<T>(fn: (attempt: number) => Promise<T>, options: RetryOptions): Promise<T> {
  const {
    retries,
    baseMs = DEFAULT_BASE_MS,
    shouldRetry = () => true,
    sleep = (ms) => delay(ms),
    random = Math.random,
  } = options;
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn(attempt);
    } catch (error) {
      if (attempt >= retries || !shouldRetry(error)) throw error;
      options.onRetry?.(error, attempt + 1);
      const ceiling = baseMs * 2 ** attempt;
      await sleep(ceiling / 2 + (ceiling / 2) * random());
    }
  }
}
