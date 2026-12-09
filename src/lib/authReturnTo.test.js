// Focused tests for the auth returnTo guard (issue #44). The guard is the
// single place that decides whether ?returnTo= is safe to redirect to, so a
// regression here is an open redirect.
import { describe, expect, it, vi } from "vitest";

import { safeReturnTo } from "./authReturnTo.js";

const ORIGIN = "https://flashflow.example";

function withSearch(search) {
  vi.stubGlobal("window", { location: { origin: ORIGIN, search } });
}

describe("safeReturnTo", () => {
  it("returns / when no returnTo is present", () => {
    withSearch("");
    expect(safeReturnTo()).toBe("/");
  });

  it("accepts a safe same-origin path", () => {
    withSearch("?returnTo=%2Fdashboard");
    expect(safeReturnTo()).toBe("/dashboard");
  });

  it("keeps query parameters on a safe path", () => {
    withSearch("?returnTo=%2Fstudy%3Fdeck%3Dabc");
    expect(safeReturnTo()).toBe("/study?deck=abc");
  });

  it("strips bootstrap parameters", () => {
    withSearch("?returnTo=%2Fdashboard%3Faccess_token%3Dsecret%26app_id%3Dx%26clear_access_token%3Dy%26app_base_url%3Dz%26functions_version%3D1%26from_url%3Dw%26ctx%3Dkeep");
    expect(safeReturnTo()).toBe("/dashboard?ctx=keep");
  });

  it("rejects a foreign origin", () => {
    withSearch("?returnTo=" + encodeURIComponent("https://evil.com/steal"));
    expect(safeReturnTo()).toBe("/");
  });

  it("rejects a protocol-relative URL", () => {
    withSearch("?returnTo=" + encodeURIComponent("//evil.com"));
    expect(safeReturnTo()).toBe("/");
  });

  it("rejects a path that normalizes to a protocol-relative URL", () => {
    withSearch("?returnTo=" + encodeURIComponent("/.//evil.com"));
    expect(safeReturnTo()).toBe("/");
  });

  it("rejects paths containing backslashes", () => {
    withSearch("?returnTo=" + encodeURIComponent("/\\evil.com"));
    expect(safeReturnTo()).toBe("/");
  });

  it("rejects non-http(s) schemes", () => {
    withSearch("?returnTo=" + encodeURIComponent("javascript:alert(1)"));
    expect(safeReturnTo()).toBe("/");
  });

  it("falls back to / when the URL cannot be parsed", () => {
    withSearch("?returnTo=" + encodeURIComponent("http://"));
    expect(safeReturnTo()).toBe("/");
  });
});
