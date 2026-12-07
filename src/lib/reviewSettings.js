import { base44 } from "@/api/base44Client";

/**
 * Which sets the user has left out of smart review. A set counts towards spaced
 * repetition unless the user explicitly turned it off, so a user with no rows
 * (every existing user) still has everything included.
 */
export async function loadExcludedDeckIds(user) {
  if (!user?.email) return new Set();
  const rows = await base44.entities.DeckReviewSetting
    .filter({ user_email: user.email }, "-updated_date", 500)
    .catch(() => []);
  return new Set(rows.filter((r) => r.enabled === false).map((r) => r.deck_id));
}

/** One row per user per set, written only when the user changes something. */
export async function setDeckIncluded(user, deckId, included) {
  if (!user?.email) return;
  const rows = await base44.entities.DeckReviewSetting
    .filter({ user_email: user.email, deck_id: deckId }, "-updated_date", 5)
    .catch(() => []);
  if (rows.length) {
    await base44.entities.DeckReviewSetting.update(rows[0].id, { enabled: included });
    return;
  }
  await base44.entities.DeckReviewSetting.create({
    user_email: user.email,
    deck_id: deckId,
    enabled: included,
  });
}

export async function setDecksIncluded(user, deckIds, included) {
  if (!user?.email || !deckIds.length) return;
  const rows = await base44.entities.DeckReviewSetting
    .filter({ user_email: user.email }, "-updated_date", 500)
    .catch(() => []);
  const byDeck = new Map(rows.map((r) => [r.deck_id, r]));
  const updates = [];
  const creates = [];
  deckIds.forEach((deckId) => {
    const existing = byDeck.get(deckId);
    if (!existing) {
      creates.push({ user_email: user.email, deck_id: deckId, enabled: included });
    } else if (existing.enabled !== included) {
      updates.push({ id: existing.id, enabled: included });
    }
  });
  if (updates.length) await base44.entities.DeckReviewSetting.bulkUpdate(updates);
  if (creates.length) await base44.entities.DeckReviewSetting.bulkCreate(creates);
}