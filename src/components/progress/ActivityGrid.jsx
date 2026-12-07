import React from "react";
import { localDayKey, startOfLocalDay } from "@/lib/srs";

const LEVELS = [
  "bg-muted",
  "bg-primary/25",
  "bg-primary/45",
  "bg-primary/70",
  "bg-primary",
];

function level(count) {
  if (!count) return LEVELS[0];
  if (count < 10) return LEVELS[1];
  if (count < 25) return LEVELS[2];
  if (count < 50) return LEVELS[3];
  return LEVELS[4];
}

/**
 * 12-week activity grid: one cell per local day, darkest where the most cards
 * were reviewed. Plain CSS divs — no chart library.
 */
export default function ActivityGrid({ days }) {
  const today = startOfLocalDay();
  const cells = [];
  for (let i = 83; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = localDayKey(d);
    cells.push({ key, date: d, count: days[key] || 0 });
  }

  return (
    <div>
      <div className="grid grid-flow-col grid-rows-7 gap-1 overflow-x-auto pb-1">
        {cells.map((c) => (
          <div
            key={c.key}
            title={`${c.count} ${c.count === 1 ? "card" : "cards"} on ${c.date.toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}`}
            className={`w-3.5 h-3.5 rounded-sm ${level(c.count)}`}
          />
        ))}
      </div>
      <div className="mt-2 flex items-center gap-1.5">
        <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">Less</span>
        {LEVELS.map((l) => (
          <span key={l} className={`w-3 h-3 rounded-sm ${l}`} />
        ))}
        <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">More</span>
      </div>
    </div>
  );
}