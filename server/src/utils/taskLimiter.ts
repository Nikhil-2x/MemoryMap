import { AppError } from './errors';

/**
 * Runs at most `maxActive` tasks at once and lets at most `maxWaiting` queue.
 * Image decoding is memory hungry, so work beyond that is refused, not buffered.
 */
export class TaskLimiter {
  private active = 0;
  private readonly waiting: (() => void)[] = [];

  constructor(
    private readonly maxActive: number,
    private readonly maxWaiting: number,
  ) {}

  async run<T>(task: () => Promise<T>): Promise<T> {
    if (this.active < this.maxActive) {
      this.active += 1;
    } else {
      if (this.waiting.length >= this.maxWaiting) {
        throw new AppError(
          429,
          'SERVER_BUSY',
          'Too many photographs are being processed. Retry shortly.',
        );
      }
      // The finishing task hands its slot over directly, so `active` is unchanged.
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    }
    try {
      return await task();
    } finally {
      const next = this.waiting.shift();
      if (next) next();
      else this.active -= 1;
    }
  }
}
