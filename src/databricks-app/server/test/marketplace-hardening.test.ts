import assert from "node:assert/strict";
import test from "node:test";
import { ApplicationError } from "../src/application-error.ts";
import {
  fetchIdempotentGetWithRetry,
  mapOutboundNetworkFailure,
  readDatabricksRequestId,
} from "../src/idempotent-http-retry.ts";
import {
  createRequestRateLimiter,
  readRetryAfterSeconds,
} from "../src/request-rate-limit.ts";
import {
  isTransientDatabaseError,
  withTransientDatabaseRetry,
} from "../src/db/transient-database-error.ts";
import { createAppHarness } from "./http-app-test-support.ts";

test("HttpApp_ReadyEndpoint_ReturnsReadyWithoutConfiguredCheck", async () => {
  const appHarness = await createAppHarness();
  try {
    const response = await fetch(`${appHarness.baseUrl}/api/health/ready`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      status: "ready",
      detail: "Readiness checks are not configured.",
    });
    assert.equal(
      response.headers
        .get("content-security-policy")
        ?.includes("script-src 'self'"),
      true,
    );
    assert.equal(response.headers.get("x-frame-options"), "DENY");
    assert.ok(response.headers.get("strict-transport-security"));
  } finally {
    await appHarness.dispose();
  }
});

test("HttpApp_ReadyEndpoint_Returns503WhenReadinessFails", async () => {
  const appHarness = await createAppHarness({
    checkReadiness: async () => ({
      ready: false,
      detail: "Lakebase is unavailable.",
    }),
  });
  try {
    const response = await fetch(`${appHarness.baseUrl}/api/health/ready`);
    assert.equal(response.status, 503);
    const body = (await response.json()) as { code?: string };
    assert.equal(body.code, "service_not_ready");
  } finally {
    await appHarness.dispose();
  }
});

test("IdempotentGetRetry_RetriesTransientStatusesAndHonorsRetryAfter", async () => {
  const attempts: number[] = [];
  let currentTime = 0;
  const response = await fetchIdempotentGetWithRetry(
    async () => {
      attempts.push(1);
      if (attempts.length < 3) {
        return new Response(null, {
          status: 503,
          headers: { "retry-after": "0" },
        });
      }
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "x-request-id": "dbx-req-1" },
      });
    },
    {
      retryDelaysMs: [1, 1, 1],
      sleep: async () => {
        currentTime += 1;
      },
    },
  );

  assert.equal(response.status, 200);
  assert.equal(attempts.length, 3);
  assert.equal(readDatabricksRequestId(response), "dbx-req-1");
  assert.equal(currentTime, 2);
});

test("OutboundNetworkFailure_MapsToEgressBlockedProblem", () => {
  const error = mapOutboundNetworkFailure(new Error("fetch failed"));
  assert.equal(error.code, "databricks_egress_blocked");
  assert.equal(error.status, 502);
});

test("TransientDatabaseRetry_RetriesConnectionErrors", async () => {
  let attempts = 0;
  const value = await withTransientDatabaseRetry(
    async () => {
      attempts += 1;
      if (attempts < 3) {
        const error = new Error("connection refused") as Error & {
          code?: string;
        };
        error.code = "57P03";
        throw error;
      }
      return "ok";
    },
    async () => undefined,
    [1, 1],
  );
  assert.equal(value, "ok");
  assert.equal(attempts, 3);
  assert.equal(isTransientDatabaseError({ code: "08006" }), true);
  assert.equal(isTransientDatabaseError({ code: "23505" }), false);
});

test("RequestRateLimiter_Throws429WithRetryAfter", () => {
  let now = 1_000;
  const limiter = createRequestRateLimiter({
    windowMs: 1_000,
    maxRequests: 2,
    now: () => now,
  });
  limiter.consume("user-a");
  limiter.consume("user-a");
  try {
    limiter.consume("user-a");
    assert.fail("expected rate limit error");
  } catch (error) {
    assert.ok(error instanceof ApplicationError);
    assert.equal(error.status, 429);
    assert.equal(error.code, "rate_limit_exceeded");
    assert.equal(readRetryAfterSeconds(error), 1);
  }
  now += 1_001;
  limiter.consume("user-a");
});
