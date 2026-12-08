import { ApplicationError } from "./application-error.ts";

const DEFAULT_RETRY_DELAYS_MS = [250, 750, 1_500] as const;
const RETRYABLE_STATUS_CODES = new Set([429, 502, 503, 504]);

/** Options for retrying an idempotent outbound HTTP GET. */
export interface IdempotentGetRetryOptions {
  maxAttempts?: number;
  retryDelaysMs?: readonly number[];
  sleep?: (delayMs: number) => Promise<void>;
  signal?: AbortSignal;
}

/**
 * Executes an idempotent GET with bounded backoff for transient upstream failures.
 * Honors `Retry-After` on 429/503 when present. Never retries non-idempotent methods.
 */
export async function fetchIdempotentGetWithRetry(
  execute: () => Promise<Response>,
  options: IdempotentGetRetryOptions = {},
): Promise<Response> {
  const retryDelaysMs = options.retryDelaysMs ?? DEFAULT_RETRY_DELAYS_MS;
  const maxAttempts = options.maxAttempts ?? retryDelaysMs.length + 1;
  const sleep = options.sleep ?? delay;
  let attempt = 0;

  while (true) {
    if (options.signal?.aborted) {
      throw options.signal.reason instanceof Error
        ? options.signal.reason
        : new Error("The request was aborted.");
    }

    const response = await execute();
    attempt += 1;

    if (
      response.ok ||
      !RETRYABLE_STATUS_CODES.has(response.status) ||
      attempt >= maxAttempts
    ) {
      return response;
    }

    const delayMs = resolveRetryDelayMs(
      response,
      retryDelaysMs[attempt - 1] ?? retryDelaysMs.at(-1) ?? 1_500,
    );
    await response.body?.cancel();
    await sleep(delayMs);
  }
}

/** Maps a blocked egress / network failure into an actionable admin error. */
export function mapOutboundNetworkFailure(error: unknown): ApplicationError {
  const detail =
    error instanceof Error ? error.message.toLowerCase() : "network failure";
  if (
    detail.includes("fetch failed") ||
    detail.includes("enotfound") ||
    detail.includes("econnrefused") ||
    detail.includes("econnreset") ||
    detail.includes("certificate") ||
    detail.includes("tls") ||
    detail.includes("network")
  ) {
    return new ApplicationError(
      502,
      "databricks_egress_blocked",
      "Outbound network access is blocked",
      "Databricks could not reach a required outbound domain. Ask an account admin to allowlist the VDAB Marketplace SEG domains and inspect system.access.outbound_network.",
    );
  }

  return new ApplicationError(
    502,
    "databricks_unavailable",
    "Databricks is unavailable",
    "Workspace resources could not be loaded. Try again shortly.",
  );
}

/** Reads a Databricks upstream request identifier from response headers. */
export function readDatabricksRequestId(
  response: Response,
): string | null {
  const headerNames = [
    "x-databricks-request-id",
    "x-request-id",
    "x-ms-request-id",
  ];
  for (const headerName of headerNames) {
    const value = response.headers.get(headerName)?.trim();
    if (value && value.length <= 200) {
      return value;
    }
  }
  return null;
}

function resolveRetryDelayMs(
  response: Response,
  fallbackDelayMs: number,
): number {
  const retryAfter = response.headers.get("retry-after")?.trim();
  if (!retryAfter) {
    return fallbackDelayMs;
  }

  const seconds = Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(Math.ceil(seconds * 1_000), 10_000);
  }

  const retryAt = Date.parse(retryAfter);
  if (!Number.isNaN(retryAt)) {
    return Math.min(Math.max(0, retryAt - Date.now()), 10_000);
  }

  return fallbackDelayMs;
}

function delay(delayMs: number): Promise<void> {
  return new Promise((resolveDelay) => setTimeout(resolveDelay, delayMs));
}
