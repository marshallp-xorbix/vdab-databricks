const DEFAULT_RETRY_DELAYS_MS = [1_000, 2_000, 4_000] as const;

/** Returns true when a PostgreSQL/network error is safe to retry briefly. */
export function isTransientDatabaseError(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return false;
  }

  const code = error.code;
  return (
    typeof code === "string" &&
    (/^08/.test(code) ||
      ["57P01", "57P03", "53300", "ECONNRESET", "ETIMEDOUT"].includes(code))
  );
}

/** Retries an idempotent database operation through brief Lakebase wakeups. */
export async function withTransientDatabaseRetry<T>(
  operation: () => Promise<T>,
  sleep: (delayMs: number) => Promise<void> = delay,
  retryDelaysMs: readonly number[] = DEFAULT_RETRY_DELAYS_MS,
): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      const delayMs = retryDelaysMs[attempt];
      if (delayMs === undefined || !isTransientDatabaseError(error)) {
        throw error;
      }
      await sleep(delayMs);
    }
  }
}

function delay(delayMs: number): Promise<void> {
  return new Promise((resolveDelay) => setTimeout(resolveDelay, delayMs));
}
