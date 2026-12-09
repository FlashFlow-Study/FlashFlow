// Focused tests for the exam short-answer matching helpers (issue #35).
import { describe, expect, it } from "vitest";
import { normalize, shortAnswerCorrect } from "./examAnswer.ts";

describe("normalize", () => {
  it("trims, lowercases and strips punctuation", () => {
    expect(normalize("  Hello, World!  ")).toBe("hello world");
    expect(normalize("New-York")).toBe("newyork");
    expect(normalize("3.14")).toBe("314");
  });
  it("collapses whitespace", () => {
    expect(normalize("a\t b\n\nc")).toBe("a b c");
  });
  it("handles empty and missing values", () => {
    expect(normalize("")).toBe("");
    expect(normalize(null)).toBe("");
    expect(normalize(undefined)).toBe("");
  });
});

describe("shortAnswerCorrect", () => {
  it("accepts an exact match, case-insensitive", () => {
    expect(shortAnswerCorrect("Paris", "paris")).toBe(true);
  });
  it("accepts the correct answer embedded as a whole word", () => {
    expect(shortAnswerCorrect("the capital of france is paris", "paris")).toBe(true);
  });
  it("rejects a partial word overlap", () => {
    expect(shortAnswerCorrect("parisian", "paris")).toBe(false);
    expect(shortAnswerCorrect("disparity", "paris")).toBe(false);
  });
  it("rejects different answers", () => {
    expect(shortAnswerCorrect("london", "paris")).toBe(false);
  });
  it("rejects empty answers", () => {
    expect(shortAnswerCorrect("", "paris")).toBe(false);
    expect(shortAnswerCorrect("paris", "")).toBe(false);
    expect(shortAnswerCorrect("   ", "paris")).toBe(false);
  });
  it("escapes regex characters in the model answer", () => {
    expect(shortAnswerCorrect("the result is 1/2", "1/2")).toBe(true);
  });
});
