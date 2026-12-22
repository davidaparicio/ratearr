export const REQUEST_TIMEOUT_MS = 6000;

/**
 * fetch that aborts the request after `timeoutMs`, so one hung host can't keep
 * a lookup (and its open connection) alive indefinitely.
 */
export function fetchWithTimeout(
  input: string,
  init: RequestInit = {},
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<Response> {
  return fetch(input, { ...init, signal: AbortSignal.timeout(timeoutMs) });
}

/**
 * Whether the page exists. Any failure other than "no such page" (blocked,
 * rate-limited, server down) throws, so it is reported as a network error and
 * retried rather than cached as "not found".
 */
export function pageExists(resp: Response, source: string): boolean {
  if (resp.ok) return true;
  if (resp.status === 404 || resp.status === 410) return false;
  throw new Error(`${source}_http_${resp.status}`);
}
