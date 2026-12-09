// Short-answer marking helpers for exam attempts. Kept in shared/ so the
// matching rules can be unit-tested without the Base44 SDK.

// Normalise an answer for short-answer comparison: trim, lowercase, strip
// punctuation, collapse whitespace.
export function normalize(s?: string | null): string {
  return String(s || "")
    .trim()
    .toLowerCase()
    .replace(/[.,/#!$%^&*;:{}=\-_`~()?"']/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function shortAnswerCorrect(answer?: string | null, correct?: string | null): boolean {
  const a = normalize(answer);
  const c = normalize(correct);
  if (!a || !c) return false;
  if (a === c) return true;
  // Whole-word containment: correct answer appears as a discrete word/phrase.
  const escaped = c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|\\W)${escaped}(\\W|$)`, "i").test(a);
}
