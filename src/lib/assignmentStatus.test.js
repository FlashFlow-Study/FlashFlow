// Force a time zone west of UTC so the date-only parsing path is actually
// exercised; the assertions still self-adjust if the override is ignored.
process.env.TZ = "America/New_York";

import { describe, expect, it } from "vitest";
import { completionStatus, dayOnly, latenessSuffix } from "./assignmentStatus.js";

// True when the local calendar day of a UTC-midnight instant is the
// previous day, i.e. the effective time zone is west of UTC.
const westOfUTC = new Date("2026-12-09T00:00:00Z").getDate() === 8;

describe("dayOnly", () => {
  it("preserves the calendar day of a date-only string", () => {
    const d = dayOnly("2026-12-09");
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 11, 9]);
  });

  it("falls back to the local calendar day for full timestamps", () => {
    const d = dayOnly("2026-12-09T10:00:00Z");
    const local = new Date("2026-12-09T10:00:00Z");
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([
      local.getFullYear(),
      local.getMonth(),
      local.getDate()
    ]);
  });
});

describe("completionStatus", () => {
  it("keeps a date-only completed date on its own calendar day", () => {
    const assignment = { due_date: "2026-12-09T00:00:00Z" };
    const completion = { status: "completed", completed_date: "2026-12-09" };
    const status = completionStatus(assignment, completion);
    if (westOfUTC) {
      // The due instant falls on 2026-12-08 local; the date-only completed
      // date must stay on 2026-12-09, making the submission one day late.
      expect(status.key).toBe("late");
      expect(status.daysLate).toBe(1);
    } else {
      // UTC or east: both resolve to local 2026-12-09 midnight.
      expect(status.key).toBe("done");
    }
  });

  it("counts daysLate for date-only pairs without timezone drift", () => {
    const assignment = { due_date: "2026-12-01" };
    const completion = { status: "completed", completed_date: "2026-12-09" };
    const status = completionStatus(assignment, completion);
    expect(status.key).toBe("late");
    expect(status.daysLate).toBe(8);
  });
});

describe("latenessSuffix", () => {
  it("renders singular and plural suffixes", () => {
    expect(latenessSuffix({ daysLate: 1, daysOverdue: 0 })).toBe(" · 1 day late");
    expect(latenessSuffix({ daysLate: 3, daysOverdue: 0 })).toBe(" · 3 days late");
    expect(latenessSuffix({ daysLate: 0, daysOverdue: 2 })).toBe(" · 2 days overdue");
    expect(latenessSuffix({ daysLate: 0, daysOverdue: 0 })).toBe("");
  });
});
