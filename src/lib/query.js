// Shared data loading helper.
//
// A failed request must never look like an empty result: that is what makes a
// screen claim "You have no decks yet" when the real answer was a 429 or a
// network blip. `loadAll` retries transient failures and then throws a tagged
// error so the caller can render a real error state instead of an empty one.

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

// Delays between attempts, in order. Jitter is added on top so a burst of
// retries from several components does not land on the same instant.
const BACKOFF_MS = [300, 900, 2000];
const MAX_JITTER_MS = 120;

const NETWORK_ERROR = /network|failed to fetch|fetch failed|load failed|timed out|timeout|econn|socket/i;

function statusOf(error) {
  const raw = error?.status ?? error?.statusCode ?? error?.response?.status;
  const status = Number(raw);
  return Number.isFinite(status) ? status : null;
}

function isRetryable(error) {
  const status = statusOf(error);
  // 401/403 are answers, not blips: retrying cannot help, and on a protected
  // page the auth layer needs to see them straight away.
  if (status !== null) return RETRYABLE_STATUSES.has(status);
  const message = String(error?.message || error || "");
  return NETWORK_ERROR.test(message) || /rate limit/i.test(message);
}

/** True for the tagged error `loadAll` throws once retries are exhausted. */
export function isDataLoadError(error) {
  return error?.isDataLoadError === true;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Run `fn` and return its result, retrying transient failures (429, 5xx,
 * network errors) with backoff. On final failure it throws an error tagged with
 * `isDataLoadError: true` rather than resolving to an empty value.
 */
export async function loadAll(fn, { retries = 3 } = {}) {
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (!isRetryable(error) || attempt === retries) break;
      const base = BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length - 1)];
      await wait(base + Math.round(Math.random() * MAX_JITTER_MS));
    }
  }

  const tagged = new Error(lastError?.message || "Couldn't load data.");
  tagged.isDataLoadError = true;
  tagged.status = statusOf(lastError);
  tagged.cause = lastError;
  throw tagged;
}