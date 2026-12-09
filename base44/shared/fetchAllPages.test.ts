// Focused tests for the page-collecting helper (issue #45).
import { describe, expect, it } from "vitest";
import { fetchAllPages } from "./fetchAllPages.ts";

describe("fetchAllPages", () => {
  it("collects every page until has_more is false", async () => {
    const calls: Array<string | null> = [];
    const rows = await fetchAllPages(async (cursor) => {
      calls.push(cursor);
      if (cursor === null) return { items: [1, 2], next_cursor: "c1", has_more: true };
      if (cursor === "c1") return { items: [3], next_cursor: "c2", has_more: true };
      return { items: [4, 5], next_cursor: null, has_more: false };
    });
    expect(rows).toEqual([1, 2, 3, 4, 5]);
    expect(calls).toEqual([null, "c1", "c2"]);
  });

  it("stops when the first page is also the last", async () => {
    const rows = await fetchAllPages(async () => ({
      items: [7],
      next_cursor: null,
      has_more: false,
    }));
    expect(rows).toEqual([7]);
  });

  it("stops even if has_more is true but no cursor is returned", async () => {
    const rows = await fetchAllPages(async () => ({
      items: [9],
      next_cursor: null,
      has_more: true,
    }));
    expect(rows).toEqual([9]);
  });

  it("returns an empty list for a page with no items", async () => {
    const rows = await fetchAllPages(async () => ({
      items: [],
      next_cursor: null,
      has_more: false,
    }));
    expect(rows).toEqual([]);
  });

  it("returns an empty list when the page shape is missing", async () => {
    const rows = await fetchAllPages(async () => undefined as never);
    expect(rows).toEqual([]);
  });
});
