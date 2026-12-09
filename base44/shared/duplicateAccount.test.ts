// Focused tests for the duplicate-account matcher (issue #40).
import { describe, expect, it } from "vitest";
import { findDuplicateMatches } from "./duplicateAccount.ts";

const row = (id: string, email: string | null, created_date: string) => ({
  id,
  email,
  created_date,
});

describe("findDuplicateMatches", () => {
  it("reports a duplicate and picks the earliest record as original", () => {
    const result = findDuplicateMatches(
      [row("new", "a@x.com", "2026-01-02T00:00:00Z"), row("old", "A@X.com ", "2026-01-01T00:00:00Z")],
      "a@x.com",
      "new"
    );
    expect(result.duplicate).toBe(true);
    expect(result.is_original).toBe(false);
    expect(result.original_created_date).toBe("2026-01-01T00:00:00Z");
    expect(result.account_count).toBe(2);
  });

  it("marks the caller as original when their record is the earliest", () => {
    const result = findDuplicateMatches(
      [row("old", "a@x.com", "2026-01-01T00:00:00Z"), row("new", "a@x.com", "2026-01-02T00:00:00Z")],
      "a@x.com",
      "old"
    );
    expect(result.duplicate).toBe(true);
    expect(result.is_original).toBe(true);
    expect(result.original_created_date).toBe("2026-01-01T00:00:00Z");
    expect(result.account_count).toBe(2);
  });

  it("reports no duplicate for a single match", () => {
    const result = findDuplicateMatches([row("only", "a@x.com", "2026-01-01T00:00:00Z")], "a@x.com", "only");
    expect(result.duplicate).toBe(false);
    expect(result.is_original).toBe(true);
    expect(result.original_created_date).toBe("2026-01-01T00:00:00Z");
    expect(result.account_count).toBe(1);
  });

  it("ignores other emails and rows with missing email", () => {
    const result = findDuplicateMatches(
      [row("other", "b@x.com", "2026-01-01T00:00:00Z"), { id: "noemail", created_date: "2026-01-01T00:00:00Z" }],
      "a@x.com",
      "caller"
    );
    expect(result.duplicate).toBe(false);
    expect(result.is_original).toBe(false);
    expect(result.original_created_date).toBeNull();
    expect(result.account_count).toBe(0);
  });

  it("tolerates a non-array input", () => {
    const result = findDuplicateMatches(null as never, "a@x.com", "caller");
    expect(result.account_count).toBe(0);
    expect(result.duplicate).toBe(false);
  });
});
