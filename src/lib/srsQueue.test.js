// Focused tests for the Smart Review queue builder (issue #37): the per-deck
// fresh-card cap and the oldest-due-first ordering are the core guarantees.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/srs", () => {
  const NEW_CARD_LIMIT = 20;
  const isDue = (dueDate, now = new Date()) => {
    if (!dueDate) return true;
    const t = new Date(dueDate).getTime();
    if (!Number.isFinite(t)) return true;
    return t <= now.getTime();
  };
  return { NEW_CARD_LIMIT, isDue, schedule: vi.fn() };
});
vi.mock("@/api/base44Client", () => ({ base44: { entities: {} } }));
vi.mock("@/lib/reviewSettings", () => ({
  loadExcludedDeckIds: vi.fn(async () => new Set()),
}));

import { buildQueue } from "./srsQueue.js";

const card = (id, deckId) => ({ id, deck_id: deckId });
const review = (cardId, dueDate) => ({ card_id: cardId, due_date: dueDate });

describe("buildQueue", () => {
  it("caps fresh cards per deck at NEW_CARD_LIMIT", () => {
    const cards = Array.from({ length: 30 }, (_, i) => card(`f${i}`, "deck-a"));
    const queue = buildQueue(cards, []);
    expect(queue.filter((item) => item.review === null)).toHaveLength(20);
    expect(queue).toHaveLength(20);
  });

  it("applies the cap per deck, not across decks", () => {
    const cards = [
      ...Array.from({ length: 25 }, (_, i) => card(`a${i}`, "deck-a")),
      ...Array.from({ length: 15 }, (_, i) => card(`b${i}`, "deck-b")),
    ];
    const queue = buildQueue(cards, []);
    expect(queue.filter((item) => item.card.deck_id === "deck-a")).toHaveLength(20);
    expect(queue.filter((item) => item.card.deck_id === "deck-b")).toHaveLength(15);
  });

  it("puts due cards first, oldest due first", () => {
    const cards = [card("c1", "deck-a"), card("c2", "deck-a"), card("c3", "deck-a")];
    const reviews = [
      review("c2", "2026-01-03T00:00:00Z"),
      review("c1", "2026-01-01T00:00:00Z"),
    ];
    const queue = buildQueue(cards, reviews, new Date("2026-01-10T00:00:00Z"));
    expect(queue.map((item) => item.card.id)).toEqual(["c1", "c2", "c3"]);
    expect(queue[2].review).toBeNull();
  });

  it("keeps not-yet-due cards out of the queue", () => {
    const cards = [card("c1", "deck-a")];
    const reviews = [review("c1", "2026-02-01T00:00:00Z")];
    const queue = buildQueue(cards, reviews, new Date("2026-01-10T00:00:00Z"));
    expect(queue).toHaveLength(0);
  });

  it("treats a card with no review as fresh and a missing due date as due", () => {
    const cards = [card("c1", "deck-a"), card("c2", "deck-a")];
    const reviews = [{ card_id: "c1", due_date: null }];
    const queue = buildQueue(cards, reviews, new Date("2026-01-10T00:00:00Z"));
    // c1 has a review with no due date -> due first; c2 has no review -> fresh.
    expect(queue.map((item) => item.card.id)).toEqual(["c1", "c2"]);
  });
});
