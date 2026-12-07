import React from "react";
import BetaBadge from "@/components/BetaBadge";

const STEPS = [
  "Pick the subject you need from the sets above and open it.",
  "Study with flashcards, multiple-choice practice or type-in recall — free, no account needed.",
  "Sit a timed mock with exam practice, then read the mark scheme feedback for each answer.",
];

export default function MocksHowTo() {
  return (
    <section className="mt-14 border border-blue-100 dark:border-blue-900/40 bg-gradient-to-br from-blue-50 to-indigo-50/50 dark:from-blue-950/30 dark:to-indigo-950/20 rounded-xl p-6 md:p-8">
      <span className="font-mono text-[10px] uppercase tracking-widest text-primary">How to use these sets</span>
      <h2 className="mt-2 font-display text-2xl md:text-3xl font-bold text-foreground">Three steps to mock-day ready</h2>

      <ol className="mt-5 space-y-3">
        {STEPS.map((step, i) => (
          <li key={step} className="flex gap-3">
            <span className="shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-mono text-[11px]">
              {i + 1}
            </span>
            <span className="font-body text-sm text-foreground leading-relaxed">
              {step}
              {i === 2 && <BetaBadge className="ml-2" />}
            </span>
          </li>
        ))}
      </ol>

      <p className="mt-5 pt-5 border-t border-blue-100 dark:border-blue-900/40 font-body text-sm text-muted-foreground">
        Teachers can assign any set to a class from the deck page — open the set, choose assign, and pick
        your class.
      </p>
    </section>
  );
}