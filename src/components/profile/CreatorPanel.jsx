import React, { useEffect, useState } from "react";
import { Star, Layers, BarChart3 } from "lucide-react";
import { base44 } from "@/api/base44Client";

/**
 * Creator panel: per-deck engagement for a verified creator. Only metrics the
 * app already stores are shown (stars and card counts). Views and copies are not
 * tracked, so they are left out rather than guessed.
 */
export default function CreatorPanel({ userId, decks = [], counts = {} }) {
  const [stars, setStars] = useState(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    base44.functions
      .invoke("creatorDeckStats", { user_id: userId })
      .then((res) => {
        if (cancelled) return;
        const map = {};
        (res.data?.decks || []).forEach((d) => { map[d.deck_id] = d.stars; });
        setStars(map);
      })
      .catch(() => { if (!cancelled) setStars({}); });
    return () => { cancelled = true; };
  }, [userId]);

  if (!stars || !decks.length) return null;

  return (
    <section className="mt-8">
      <div className="flex items-center gap-2">
        <BarChart3 className="w-4 h-4 text-primary" />
        <h2 className="font-display text-2xl font-bold text-foreground">Creator panel</h2>
      </div>
      <p className="mt-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        Per-deck engagement · views and copies aren't tracked yet
      </p>
      <div className="mt-4 divide-y divide-border border border-border rounded-md bg-card">
        {decks.map((d) => (
          <div key={d.id} className="px-4 py-3 flex items-center justify-between gap-4">
            <span className="font-body text-sm text-foreground truncate">{d.title}</span>
            <span className="flex items-center gap-4 shrink-0 font-mono text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Layers className="w-3.5 h-3.5" /> {counts[d.id] ?? "—"}
              </span>
              <span className="inline-flex items-center gap-1">
                <Star className="w-3.5 h-3.5 text-amber-500" /> {stars[d.id] ?? 0}
              </span>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}