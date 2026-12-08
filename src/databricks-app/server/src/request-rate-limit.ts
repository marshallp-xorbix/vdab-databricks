import { ApplicationError } from "./application-error.ts";

/** Configuration for a simple in-memory sliding-window limiter. */
export interface RequestRateLimitOptions {
  windowMs: number;
  maxRequests: number;
  now?: () => number;
}

interface RateLimitBucket {
  timestamps: number[];
}

/** Creates a per-key rate limiter suitable for a single App compute instance. */
export function createRequestRateLimiter(options: RequestRateLimitOptions): {
  consume: (key: string) => void;
} {
  const buckets = new Map<string, RateLimitBucket>();
  const now = options.now ?? Date.now;

  return {
    consume(key: string): void {
      const currentTime = now();
      const bucket = buckets.get(key) ?? { timestamps: [] };
      bucket.timestamps = bucket.timestamps.filter(
        (timestamp) => currentTime - timestamp < options.windowMs,
      );
      if (bucket.timestamps.length >= options.maxRequests) {
        const oldest = bucket.timestamps[0] ?? currentTime;
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((options.windowMs - (currentTime - oldest)) / 1_000),
        );
        const error = new ApplicationError(
          429,
          "rate_limit_exceeded",
          "Too many requests",
          `This action is rate limited. Retry after ${retryAfterSeconds} seconds.`,
        );
        (error as ApplicationError & { retryAfterSeconds?: number }).retryAfterSeconds =
          retryAfterSeconds;
        throw error;
      }

      bucket.timestamps.push(currentTime);
      buckets.set(key, bucket);
    },
  };
}

/** Reads an optional Retry-After seconds value attached to a rate-limit error. */
export function readRetryAfterSeconds(error: ApplicationError): number | null {
  if (
    "retryAfterSeconds" in error &&
    typeof error.retryAfterSeconds === "number" &&
    Number.isInteger(error.retryAfterSeconds) &&
    error.retryAfterSeconds > 0
  ) {
    return error.retryAfterSeconds;
  }
  return null;
}
