// Focused tests for the per-deck star counter (issue #38).
import { describe, expect, it } from "vitest";
import { countStarsByDeck } from "./creatorDeckStats.ts";

describe("countStarsByDeck", () => {
  it("counts stars per deck across many rows", () => {
    const stars = countStarsByDeck([
      { deck_id: "a" },
      { deck_id: "b" },
      { deck_id: "a" },
      { deck_id: "c" },
      { deck_id: "a" },
    ]);
    expect(stars).toEqual({ a: 3, b: 1, c: 1 });
  });

  it("ignores rows without a deck id", () => {
    const stars = countStarsByDeck([
      { deck_id: "a" },
      {},
      { deck_id: null },
      { deck_id: "" },
    ]);
    expect(stars).toEqual({ a: 1 });
  });

  it("accumulates into an existing map", () => {
    const existing: Record<string, number> = { a: 2 };
    const stars = countStarsByDeck([{ deck_id: "a" }, { deck_id: "b" }], existing);
    expect(stars).toBe(existing);
    expect(stars).toEqual({ a: 3, b: 1 });
  });

  it("returns an empty map for empty or missing input", () => {
    expect(countStarsByDeck([])).toEqual({});
    expect(countStarsByDeck(null as never)).toEqual({});
  });
});
