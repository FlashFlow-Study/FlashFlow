/**
 * Deck visibility helpers. A deck has one of three visibility states:
 *   "private"  — only the owner (and classroom members) can see it
 *   "unlisted" — not listed publicly, but any logged-in user with the direct
 *                link can view and study it (treated like public for read access)
 *   "public"   — open via link, and shown on the owner's profile page
 * The legacy `is_public` boolean stays true only when visibility === "public".
 * Discover is a separate opt-in: only decks with discover_listed === true are
 * listed there, and only verified creators can set it.
 */
export function deckVisibility(deck) {
  if (!deck) return "private";
  if (deck.visibility === "public" || deck.visibility === "unlisted") return deck.visibility;
  if (deck.visibility === "private") return "private";
  // Legacy decks created before the visibility field: derive from is_public.
  return deck.is_public ? "public" : "private";
}

/**
 * A set shared with a class or study group is private to that class's members:
 * it can never be public or unlisted. Checked on every write path.
 */
export function isClassDeck(deck) {
  return !!String(deck?.classroom_id || "").trim();
}

/** Shown in place of the visibility control on a class or group set. */
export const CLASS_DECK_PRIVATE_NOTE =
  "Sets shared with a class stay private to its members.";