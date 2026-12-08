import type { IncomingMessage, ServerResponse } from "node:http";

/** Creates an AbortSignal that fires when the client disconnects. */
export function createRequestAbortSignal(
  request: IncomingMessage,
  response: ServerResponse,
): AbortSignal {
  const controller = new AbortController();
  const abort = (): void => {
    if (!controller.signal.aborted) {
      controller.abort();
    }
  };

  if (request.aborted || request.destroyed) {
    abort();
    return controller.signal;
  }

  request.once("aborted", abort);
  request.once("close", abort);
  response.once("close", () => {
    if (!response.writableEnded) {
      abort();
    }
  });
  return controller.signal;
}
