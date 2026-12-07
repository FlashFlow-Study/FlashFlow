// Shared moderation constants used by the content scan and the account
// standing view, so the number a user sees always matches the rule enforced.

/** Pending flags on distinct decks needed to auto-suspend an account. */
export const AUTO_SUSPEND_THRESHOLD = 3;

/** Flags counted toward suspension (a dismissed flag no longer counts). */
export function countedFlags(flags: any[]) {
  return (flags || []).filter((f) => f && f.status === 'pending');
}

/** One deck can only produce one counted flag, however often it is scanned. */
export function uniqueFlagKeys(flags: any[]) {
  const seen = new Set<string>();
  const out: any[] = [];
  for (const f of countedFlags(flags)) {
    const key = f.deck_id || f.id;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(f);
  }
  return out;
}