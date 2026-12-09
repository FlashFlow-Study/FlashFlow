// Focused tests for the live-game answer grading helpers (issue #34).
import { describe, expect, it } from "vitest";
import {
  buildChoiceOptions, genCode, isAnswerCorrect, levenshtein, normalize, normalizeAnswer,
  roundTimeLimit, shouldGradeWithAI, speedBonus, shuffle,
} from "./liveGame.ts";

describe("normalize", () => {
  it("lowercases, drops accents and punctuation, collapses spaces", () => {
    expect(normalize("  Café!  ")).toBe("cafe");
    expect(normalize("Hello,   World")).toBe("hello world");
  });
  it("keeps apostrophes", () => {
    expect(normalize("It’s")).toBe("it's");
  });
  it("handles empty and non-strings safely", () => {
    expect(normalize("")).toBe("");
    expect(normalize(null)).toBe("");
  });
});

describe("normalizeAnswer", () => {
  it("drops one leading article", () => {
    expect(normalizeAnswer("The mitochondria")).toBe("mitochondria");
    expect(normalizeAnswer("A dog")).toBe("dog");
    expect(normalizeAnswer("an apple")).toBe("apple");
  });
  it("keeps articles that are not leading", () => {
    expect(normalizeAnswer("the man and the sea")).toBe("man and the sea");
  });
});

describe("levenshtein", () => {
  it("counts edits", () => {
    expect(levenshtein("kitten", "sitting")).toBe(3);
    expect(levenshtein("same", "same")).toBe(0);
    expect(levenshtein("", "abc")).toBe(3);
  });
});

describe("isAnswerCorrect", () => {
  it("accepts the same answer in any case with punctuation and a leading article", () => {
    expect(isAnswerCorrect("The Mitochondria!", "mitochondria", false)).toBe(true);
    expect(isAnswerCorrect("  Café  ", "CAFE", false)).toBe(true);
  });
  it("accepts the same words in any order", () => {
    expect(isAnswerCorrect("big dog", "dog big", false)).toBe(true);
  });
  it("tolerates a small typo in a longer answer", () => {
    expect(isAnswerCorrect("mitochondria", "mitochondia", false)).toBe(true);
  });
  it("tolerates a small typo per word in multi-word answers", () => {
    expect(isAnswerCorrect("big dogs", "big dogz", false)).toBe(true);
  });
  it("rejects clearly different answers", () => {
    expect(isAnswerCorrect("nucleus", "ribosome", false)).toBe(false);
    expect(isAnswerCorrect("cat", "car", false)).toBe(false); // too short for typo tolerance
  });
  it("is strict on spelling for two-language decks", () => {
    expect(isAnswerCorrect("mitochondria", "mitochondia", true)).toBe(false);
    expect(isAnswerCorrect("The Mitochondria", "mitochondria", true)).toBe(true); // exact match still counts
  });
  it("rejects empty answers", () => {
    expect(isAnswerCorrect("", "mitochondria", false)).toBe(false);
    expect(isAnswerCorrect("mitochondria", "", false)).toBe(false);
  });
});

describe("shouldGradeWithAI", () => {
  it("sends only plausible long answers", () => {
    expect(shouldGradeWithAI("he is going to the shop", "he goes to the shop")).toBe(true);
  });
  it("keeps short answers on the exact/typo check", () => {
    expect(shouldGradeWithAI("the answer", "the answer")).toBe(false);
    expect(shouldGradeWithAI("mitochondria", "ribosomes!!")).toBe(false); // model answer under 12 chars
  });
  it("keeps numbers and symbols out of the model", () => {
    expect(shouldGradeWithAI("42%", "42.5%")).toBe(false);
  });
  it("rejects answers much shorter than expected", () => {
    expect(shouldGradeWithAI("yes", "the mitochondria is the powerhouse of the cell")).toBe(false);
  });
});

describe("buildChoiceOptions", () => {
  it("returns the right answer plus distinct wrong answers", () => {
    const opts = buildChoiceOptions("Café", ["Mitochondria", "Nucleus", "Ribosome", "the café", "mitochondria"], "seed1", 4);
    expect(opts).toHaveLength(4);
    expect(opts).toContain("Café");
    expect(opts).toContain("Mitochondria");
    expect(opts).toContain("Nucleus");
    expect(opts).toContain("Ribosome");
  });
  it("is deterministic for the same seed", () => {
    const a = buildChoiceOptions("Café", ["Mitochondria", "Nucleus", "Ribosome"], "s", 4);
    const b = buildChoiceOptions("Café", ["Mitochondria", "Nucleus", "Ribosome"], "s", 4);
    expect(a).toEqual(b);
  });
  it("never offers an answer that normalizes to the correct one", () => {
    const opts = buildChoiceOptions("Paris", ["PARIS", "paris!", "London"], "s2", 4);
    expect(opts).toContain("Paris");
    expect(opts).not.toContain("PARIS");
    expect(opts).not.toContain("paris!");
  });
});

describe("speedBonus", () => {
  const start = "2026-01-01T00:00:00.000Z";
  it("is 100 at the start and 0 after the limit", () => {
    expect(speedBonus(start, new Date(start).getTime(), 10)).toBe(100);
    expect(speedBonus(start, new Date(start).getTime() + 10000, 10)).toBe(0);
    expect(speedBonus(start, new Date(start).getTime() + 15000, 10)).toBe(0);
  });
  it("decays linearly with the limit", () => {
    expect(speedBonus(start, new Date(start).getTime() + 5000, 10)).toBe(50);
  });
  it("is 0 with no start time", () => {
    expect(speedBonus(null)).toBe(0);
  });
});

describe("roundTimeLimit", () => {
  it("gives long cards more time", () => {
    expect(roundTimeLimit({ front: "a".repeat(81), back: "x" })).toBe(30);
    expect(roundTimeLimit({ front: "a", back: "b".repeat(41) })).toBe(30);
  });
  it("defaults short cards to 15 seconds", () => {
    expect(roundTimeLimit({ front: "what is a cell", back: "a cell" })).toBe(15);
  });
});

describe("misc helpers", () => {
  it("genCode has no confusing characters", () => {
    for (let i = 0; i < 50; i++) {
      const c = genCode(5);
      expect(c).toHaveLength(5);
      expect(c).not.toMatch(/[0O1I]/);
    }
  });
  it("shuffle returns a permutation", () => {
    const arr = ["a", "b", "c", "d", "e"];
    const s = shuffle(arr);
    expect(s).toHaveLength(arr.length);
    expect([...s].sort()).toEqual([...arr].sort());
  });
});
