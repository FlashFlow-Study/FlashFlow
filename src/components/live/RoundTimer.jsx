import React from "react";
import { Clock } from "lucide-react";

// Round clock for live race games: seconds left plus a bar that drains.
export default function RoundTimer({ remainingMs, totalSeconds, large = false }) {
  const total = Math.max(1, totalSeconds || 1);
  const secs = Math.max(0, Math.ceil(remainingMs / 1000));
  const frac = Math.max(0, Math.min(1, remainingMs / (total * 1000)));

  const text = frac > 0.5 ? "text-primary" : frac > 0.2 ? "text-amber-600 dark:text-amber-400" : "text-destructive";
  const fill = frac > 0.5 ? "bg-primary" : frac > 0.2 ? "bg-amber-500" : "bg-destructive";

  return (
    <div className="flex items-center gap-4">
      <div className={`flex items-baseline gap-1.5 shrink-0 ${text}`}>
        <Clock className={large ? "w-6 h-6 self-center" : "w-4 h-4 self-center"} />
        <span className={`font-mono font-bold tabular-nums ${large ? "text-5xl" : "text-2xl"}`}>{secs}</span>
        <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">sec</span>
      </div>
      <div className={`flex-1 bg-secondary rounded-full overflow-hidden ${large ? "h-4" : "h-2.5"}`}>
        <div
          className={`h-full rounded-full ${fill} transition-[width] duration-200 ease-linear`}
          style={{ width: `${frac * 100}%` }}
        />
      </div>
    </div>
  );
}