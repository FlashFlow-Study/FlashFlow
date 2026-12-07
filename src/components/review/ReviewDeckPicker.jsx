import React, { useState } from "react";
import { ChevronDown, ListChecks } from "lucide-react";
import { Switch } from "@/components/ui/switch";

/** Chooses which sets feed the cross-deck smart review queue. */
export default function ReviewDeckPicker({ decks, included, onToggle, onAll, busy, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const includedCount = decks.filter((d) => included.has(d.id)).length;

  return (
    <div className="border border-border bg-card rounded-md">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          <ListChecks className="w-3.5 h-3.5 text-primary" />
          Sets in this review · {includedCount} of {decks.length} included
        </span>
        <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="border-t border-border px-4 py-3">
          <div className="flex items-center gap-3 mb-1">
            <button
              onClick={() => onAll(true)}
              disabled={busy}
              className="font-mono text-[10px] uppercase tracking-widest text-primary disabled:opacity-50"
            >
              Select all
            </button>
            <span className="text-muted-foreground">·</span>
            <button
              onClick={() => onAll(false)}
              disabled={busy}
              className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground hover:text-foreground disabled:opacity-50"
            >
              Clear all
            </button>
          </div>
          <div className="divide-y divide-border">
            {decks.map((d) => (
              <div key={d.id} className="flex items-center justify-between gap-3 py-2">
                <span className="font-body text-sm text-foreground truncate">{d.title}</span>
                <Switch
                  checked={included.has(d.id)}
                  onCheckedChange={(v) => onToggle(d.id, v)}
                  disabled={busy}
                  aria-label={`Include ${d.title} in smart review`}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}