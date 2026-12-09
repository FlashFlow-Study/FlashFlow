// Pure per-deck star counting for the creator deck-stats endpoint (issue #38).
// Star rows are fetched with the service role elsewhere; this helper owns the
// aggregation so it stays testable outside the Base44 function runtime.

export interface StarRowLike {
  deck_id?: string | null;
}

export function countStarsByDeck(rows: StarRowLike[], target?: Record<string, number>): Record<string, number> {
  const stars: Record<string, number> = target ?? {};
  (Array.isArray(rows) ? rows : []).forEach((r) => {
    if (r.deck_id) stars[r.deck_id] = (stars[r.deck_id] || 0) + 1;
  });
  return stars;
}
