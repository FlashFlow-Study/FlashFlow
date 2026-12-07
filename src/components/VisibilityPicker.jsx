import React from "react";
import { Lock, Link2, Globe } from "lucide-react";

const OPTIONS = [
  { value: "private", label: "Private", icon: Lock },
  { value: "unlisted", label: "Unlisted", icon: Link2 },
  { value: "public", label: "Public", icon: Globe },
];

export default function VisibilityPicker({ value, onChange, block = false, compact = false, className = "" }) {
  // Compact form: three small pills in one row (32px on pointer devices, a
  // 40px tap target on touch screens).
  if (compact) {
    return (
      <div className={`inline-flex items-center gap-1 ${className}`} role="group" aria-label="Set visibility">
        {OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              aria-pressed={active}
              className={`inline-flex items-center justify-center gap-1.5 h-10 sm:h-8 px-2.5 rounded-md border font-mono text-[10px] uppercase tracking-widest transition-colors ${
                active
                  ? "bg-primary border-primary text-primary-foreground"
                  : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-foreground/30"
              }`}
            >
              <Icon className="w-3 h-3" />
              {opt.label}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className={`${block ? "w-full flex" : "inline-flex"} border border-border rounded-md overflow-hidden ${className}`}>
      {OPTIONS.map((opt, i) => {
        const Icon = opt.icon;
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`${block ? "flex-1" : ""} inline-flex items-center justify-center gap-1.5 px-3 py-2.5 font-mono text-[10px] uppercase tracking-widest transition-colors ${
              i < OPTIONS.length - 1 ? "border-r border-border" : ""
            } ${active ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground"}`}
          >
            <Icon className="w-3 h-3" />
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}