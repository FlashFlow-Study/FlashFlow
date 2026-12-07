import React, { useEffect, useState } from "react";
import { Loader2, Star, Check, Minus } from "lucide-react";
import { base44 } from "@/api/base44Client";

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

// Read-only: everything the rating prompt has collected.
export default function FeedbackList() {
  const [items, setItems] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const records = await base44.entities.AppFeedback.list("-created_date", 200);
        setItems(records);
      } catch {
        setItems([]);
      }
    })();
  }, []);

  const count = items?.length || 0;
  const average = count ? items.reduce((sum, r) => sum + (r.rating || 0), 0) / count : 0;

  return (
    <section className="p-6 border border-border bg-card rounded-xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-foreground tracking-tight">App feedback</h2>
          <p className="mt-1 font-body text-sm text-muted-foreground">
            Ratings and notes sent from the in-app prompt. Read-only.
          </p>
        </div>
        {items !== null && count > 0 && (
          <div className="flex items-center gap-4">
            <span className="text-right">
              <span className="block font-display text-2xl text-foreground leading-none">{count}</span>
              <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">responses</span>
            </span>
            <span className="text-right">
              <span className="block font-display text-2xl text-foreground leading-none">
                {average.toFixed(1)}
              </span>
              <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">average</span>
            </span>
          </div>
        )}
      </div>

      {items === null ? (
        <div className="py-10 flex items-center justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
        </div>
      ) : count === 0 ? (
        <p className="mt-5 font-body text-sm text-muted-foreground">No feedback yet.</p>
      ) : (
        <ul className="mt-5 divide-y divide-border">
          {items.map((r) => (
            <li key={r.id} className="py-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="flex items-center gap-0.5" aria-label={`${r.rating} out of 5`}>
                  {[1, 2, 3, 4, 5].map((v) => (
                    <Star
                      key={v}
                      className={`w-3.5 h-3.5 ${v <= (r.rating || 0) ? "fill-current text-primary" : "text-muted-foreground"}`}
                      strokeWidth={1.5}
                    />
                  ))}
                </span>
                <span className="font-mono text-xs text-foreground break-all">{r.user_email}</span>
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  {formatDate(r.created_date)}
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  {r.share_permission ? (
                    <>
                      <Check className="w-3 h-3 text-positive" /> Quote allowed
                    </>
                  ) : (
                    <>
                      <Minus className="w-3 h-3" /> Private
                    </>
                  )}
                </span>
              </div>

              {r.testimonial && (
                <p className="mt-2 font-body text-sm text-foreground whitespace-pre-wrap">{r.testimonial}</p>
              )}
              {r.improvement_note && (
                <p className="mt-2 font-body text-sm text-muted-foreground whitespace-pre-wrap border-l-2 border-border pl-3">
                  {r.improvement_note}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}