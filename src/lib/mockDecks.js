const MOCK_TAG = "mock exams";
const A_LEVEL_TAGS = ["a level", "a-level", "alevel"];
const GENERIC_TAGS = new Set([
  "mock exams",
  "mock exam",
  "mock",
  "mocks",
  "gcse",
  "a level",
  "a-level",
  "alevel",
]);

const tagsOf = (deck) => (Array.isArray(deck?.tags) ? deck.tags : []).map((t) => String(t).trim().toLowerCase());

export function isMockDeck(deck) {
  // Class and group sets are never public, so they can never be mock sets.
  return deck?.is_public === true && !deck?.classroom_id && tagsOf(deck).includes(MOCK_TAG);
}

export function isALevel(deck) {
  return tagsOf(deck).some((t) => A_LEVEL_TAGS.includes(t));
}

/** Subject tags for a card: everything except the structural mock/level tags. */
export function subjectTags(deck) {
  return (Array.isArray(deck?.tags) ? deck.tags : [])
    .filter((t) => !GENERIC_TAGS.has(String(t).trim().toLowerCase()))
    .slice(0, 4);
}

/** Sorted by title, split into the two exam stages (GCSE first on the page). */
export function splitMockDecks(decks) {
  const sorted = [...decks].sort((a, b) => (a.title || "").localeCompare(b.title || ""));
  return {
    gcse: sorted.filter((d) => !isALevel(d)),
    alevel: sorted.filter((d) => isALevel(d)),
  };
}