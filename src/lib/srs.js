// Spaced-repetition scheduling for Smart review.
// All day boundaries are computed in the user's LOCAL timezone so a card is
// never treated as due a day early (UTC midnight is 1am BST in the UK).

export const NEW_CARD_LIMIT = 20; // unreviewed cards offered per set, per session
export const MAX_INTERVAL_DAYS = 180;
const MIN_EASE = 1.3;
const MAX_EASE = 3.0;
const AGAIN_MS = 10 * 60 * 1000;

export function startOfLocalDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function localDayKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

// A card with no schedule is treated as due; otherwise it is due once its
// due timestamp (a local start-of-day, or now + 10 minutes after a lapse) passes.
export function isDue(dueDate, now = new Date()) {
  if (!dueDate) return true;
  const t = new Date(dueDate).getTime();
  if (!Number.isFinite(t)) return true;
  return t <= now.getTime();
}

export function dueAfterDays(days) {
  const d = startOfLocalDay();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

function clampEase(value) {
  return Math.min(MAX_EASE, Math.max(MIN_EASE, Math.round(value * 100) / 100));
}

/**
 * Work out the next schedule for a card.
 * `rating` is one of "again" | "hard" | "good" | "easy".
 * `review` is the existing CardReview record (or null for a new card).
 */
export function schedule(review, rating, now = new Date()) {
  const ease = Number(review?.ease) || 2.5;
  const prevInterval = Number(review?.interval_days) || 0;
  const reps = Number(review?.reps) || 0;
  const isNew = reps === 0;
  let nextEase = ease;
  let interval;
  let lapses = Number(review?.lapses) || 0;

  if (rating === "again") {
    nextEase = clampEase(ease - 0.2);
    interval = 1;
    lapses += 1;
  } else if (rating === "hard") {
    nextEase = clampEase(ease - 0.15);
    interval = isNew ? 1 : Math.round(prevInterval * 1.2);
  } else if (rating === "easy") {
    nextEase = clampEase(ease + 0.15);
    interval = isNew ? 4 : Math.round(prevInterval * 1.3);
  } else {
    interval = isNew ? 1 : Math.round(prevInterval * ease);
  }

  interval = Math.min(MAX_INTERVAL_DAYS, Math.max(1, interval));

  return {
    ease: nextEase,
    interval_days: interval,
    reps: reps + 1,
    lapses,
    due_date:
      rating === "again"
        ? new Date(now.getTime() + AGAIN_MS).toISOString()
        : dueAfterDays(interval),
    last_reviewed: now.toISOString(),
  };
}