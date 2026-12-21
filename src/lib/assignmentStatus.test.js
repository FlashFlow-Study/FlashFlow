import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { completionStatus, latenessSuffix } from "./assignmentStatus.js";

// Fixed "today" so the overdue / not-yet-due cases never depend on the
// date the suite happens to run.
const TODAY = new Date(2026, 0, 15, 12, 0, 0);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(TODAY);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("completionStatus", () => {
  it("is done when completed before the due date", () => {
    expect(
      completionStatus(
        { due_date: "2026-01-20" },
        { status: "completed", completed_date: "2026-01-18" },
      ),
    ).toEqual({ key: "done", label: "Done", tone: "positive" });
  });

  it("is done when completed on the due date itself", () => {
    expect(
      completionStatus(
        { due_date: "2026-01-20" },
        { status: "completed", completed_date: "2026-01-20" },
      ),
    ).toEqual({ key: "done", label: "Done", tone: "positive" });
  });

  it("is late with whole daysLate when completed after the due date", () => {
    expect(
      completionStatus(
        { due_date: "2026-01-10" },
        { status: "completed", completed_date: "2026-01-13" },
      ),
    ).toEqual({ key: "late", label: "Done, but late", daysLate: 3, tone: "amber" });
  });

  it("counts a single day late as 1, never 0", () => {
    const status = completionStatus(
      { due_date: "2026-01-10" },
      { status: "completed", completed_date: "2026-01-11" },
    );
    expect(status.key).toBe("late");
    expect(status.daysLate).toBe(1);
  });

  it("is overdue with daysOverdue when not done and the due date has passed", () => {
    expect(completionStatus({ due_date: "2026-01-12" }, null)).toEqual({
      key: "overdue",
      label: "Overdue",
      daysOverdue: 3,
      tone: "destructive",
    });
  });

  it("is not done when the due date is still in the future", () => {
    expect(completionStatus({ due_date: "2026-01-20" }, null)).toEqual({
      key: "notdone",
      label: "Not done",
      tone: "muted",
    });
    expect(
      completionStatus({ due_date: "2026-01-20" }, { status: "in_progress" }),
    ).toEqual({ key: "notdone", label: "Not done", tone: "muted" });
  });

  it("is not done on the due date itself", () => {
    expect(completionStatus({ due_date: "2026-01-15" }, null).key).toBe("notdone");
  });

  it("handles a missing due date or completion record", () => {
    expect(completionStatus({}, null).key).toBe("notdone");
    expect(completionStatus(null, { status: "completed" }).key).toBe("done");
  });
});

describe("latenessSuffix", () => {
  it("pluralizes late and overdue day counts", () => {
    expect(latenessSuffix({ daysLate: 1 })).toBe(" · 1 day late");
    expect(latenessSuffix({ daysLate: 4 })).toBe(" · 4 days late");
    expect(latenessSuffix({ daysOverdue: 1 })).toBe(" · 1 day overdue");
    expect(latenessSuffix({ daysOverdue: 2 })).toBe(" · 2 days overdue");
  });

  it("is empty when neither count is positive", () => {
    expect(latenessSuffix({})).toBe("");
    expect(latenessSuffix({ daysLate: 0, daysOverdue: 0 })).toBe("");
  });
});
