import React from "react";
import { Link } from "react-router-dom";
import { CalendarClock } from "lucide-react";

/** Home banner: how many cards spaced repetition has ready today. */
export default function DueTodayCard({ count }) {
  if (!count) return null;
  return (
    <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-blue-200 dark:border-blue-900/50 bg-card rounded-xl p-5">
      <div className="flex items-center gap-3">
        <span className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
          <CalendarClock className="w-5 h-5 text-primary" />
        </span>
        <div>
          <p className="font-display text-lg text-foreground">
            {count} {count === 1 ? "card" : "cards"} due today
          </p>
          <p className="font-body text-sm text-muted-foreground">
            Picked for you by spaced repetition. Reviewing now is what makes it stick.
          </p>
        </div>
      </div>
      <Link
        to="/review"
        className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest hover:opacity-90 transition-opacity rounded-md shrink-0"
      >
        Start review
      </Link>
    </div>
  );
}