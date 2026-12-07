import { base44 } from "@/api/base44Client";
import { isDue, schedule, NEW_CARD_LIMIT } from "@/lib/srs";
import { loadExcludedDeckIds } from "@/lib/reviewSettings";

/**
 * Turn a set of cards and their review records into a study queue:
 * due cards oldest-due first, then a capped number of never-reviewed cards.
 * Each item is { card, review } where review may be null.
 */
export function buildQueue(cards, reviews, now = new Date()) {
  const byCard = new Map((reviews || []).map((r) => [r.card_id, r]));
  const due = [];
  const freshByDeck = new Map();

  (cards || []).forEach((card) => {
    const review = byCard.get(card.id);
    if (!review) {
      const list = freshByDeck.get(card.deck_id) || [];
      list.push(card);
      freshByDeck.set(card.deck_id, list);
      return;
    }
    if (isDue(review.due_date, now)) {
      const at = new Date(review.due_date).getTime();
      due.push({ card, review, at: Number.isFinite(at) ? at : 0 });
    }
  });

  due.sort((a, b) => a.at - b.at);
  const fresh = [];
  freshByDeck.forEach((list) => fresh.push(...list.slice(0, NEW_CARD_LIMIT)));

  return [
    ...due.map(({ card, review }) => ({ card, review })),
    ...fresh.map((card) => ({ card, review: null })),
  ];
}

export async function loadDeckQueue(user, deckId, cards) {
  const [excluded, reviews, list] = await Promise.all([
    loadExcludedDeckIds(user),
    base44.entities.CardReview.filter(
      { user_email: user.email, deck_id: deckId },
      "due_date",
      500
    ).catch(() => []),
    cards
      ? Promise.resolve(cards)
      : base44.entities.Card.filter({ deck_id: deckId }, "order", 1000),
  ]);
  // A set the user left out of smart review has nothing due.
  if (excluded.has(deckId)) return [];
  return buildQueue(list, reviews);
}

/**
 * Queue across every deck the user owns, due cards oldest first. New cards are
 * limited per deck so a large library can't produce an endless session.
 */
export async function loadAllDueQueue(user) {
  const [excluded, reviews, ownedByOwner, ownedByCreator] = await Promise.all([
    loadExcludedDeckIds(user),
    base44.entities.CardReview.filter({ user_email: user.email }, "due_date", 500).catch(() => []),
    base44.entities.Deck.filter({ owner_user_id: user.id }, "-created_date", 100).catch(() => []),
    base44.entities.Deck.filter({ created_by_id: user.id }, "-created_date", 100).catch(() => []),
  ]);

  // Every set with review history, including the ones switched off, so the
  // picker can list them all.
  const reviewDeckIds = [...new Set(reviews.map((r) => r.deck_id))];

  const decks = new Map();
  [...ownedByOwner, ...ownedByCreator].forEach((d) => decks.set(d.id, d));
  const deckIds = [...decks.keys()];
  if (!deckIds.length) return { queue: [], decks, reviewDeckIds };

  const cards = await base44.entities.Card.filter(
    { deck_id: { $in: deckIds } },
    "order",
    1000
  ).catch(() => []);

  const queue = buildQueue(
    cards.filter((c) => !excluded.has(c.deck_id)),
    reviews.filter((r) => !excluded.has(r.deck_id))
  ).filter((item) => decks.has(item.card.deck_id));
  return { queue, decks, reviewDeckIds };
}

// Per-deck "due today" counts, cached briefly so a page full of deck cards
// shares a single pair of requests instead of one set per card.
const dueCache = new Map();
const CACHE_MS = 60 * 1000;

export function invalidateDueCounts(userEmail) {
  dueCache.delete(userEmail);
}

export function getDueCounts(user) {
  if (!user?.email) return Promise.resolve({});
  const hit = dueCache.get(user.email);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.promise;

  const promise = (async () => {
    const [excluded, reviews, ownedByOwner, ownedByCreator] = await Promise.all([
      loadExcludedDeckIds(user),
      base44.entities.CardReview.filter({ user_email: user.email }, "due_date", 500).catch(() => []),
      base44.entities.Deck.filter({ owner_user_id: user.id }, "-created_date", 100).catch(() => []),
      base44.entities.Deck.filter({ created_by_id: user.id }, "-created_date", 100).catch(() => []),
    ]);
    const deckIds = [...new Set([...ownedByOwner, ...ownedByCreator].map((d) => d.id))];
    if (!deckIds.length) return {};

    const cards = await base44.entities.Card.filter(
      { deck_id: { $in: deckIds } },
      "order",
      1000
    ).catch(() => []);

    const reviewed = new Set(reviews.map((r) => r.card_id));
    const counts = {};
    reviews.forEach((r) => {
      if (excluded.has(r.deck_id)) return;
      if (isDue(r.due_date)) counts[r.deck_id] = (counts[r.deck_id] || 0) + 1;
    });
    const freshByDeck = {};
    cards.forEach((c) => {
      if (reviewed.has(c.id) || excluded.has(c.deck_id)) return;
      freshByDeck[c.deck_id] = (freshByDeck[c.deck_id] || 0) + 1;
    });
    Object.entries(freshByDeck).forEach(([deckId, n]) => {
      counts[deckId] = (counts[deckId] || 0) + Math.min(n, NEW_CARD_LIMIT);
    });
    return counts;
  })().catch(() => ({}));

  dueCache.set(user.email, { promise, at: Date.now() });
  return promise;
}

/**
 * Upsert the review record for one card and return the saved record.
 * Existing records are updated in place; only never-reviewed cards create one.
 */
export async function saveReview({ user, card, review, rating, createdThisSession = {} }) {
  const next = schedule(review, rating);
  const existingId = review?.id || createdThisSession[card.id];
  if (existingId) {
    await base44.entities.CardReview.update(existingId, next);
    invalidateDueCounts(user.email);
    return { id: existingId, ...next };
  }
  const created = await base44.entities.CardReview.create({
    user_email: user.email,
    card_id: card.id,
    deck_id: card.deck_id,
    ...next,
  });
  invalidateDueCounts(user.email);
  return created;
}