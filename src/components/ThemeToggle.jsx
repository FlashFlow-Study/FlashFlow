import React, { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Sun, Moon, Monitor } from "lucide-react";

const ORDER = ["light", "dark", "system"];

const META = {
  light: { icon: Sun, label: "Light" },
  dark: { icon: Moon, label: "Dark" },
  system: { icon: Monitor, label: "System" },
};

/**
 * Cycles the colour theme light → dark → system. Renders a same-size
 * placeholder until the theme resolves so the icon never flashes wrong.
 */
export default function ThemeToggle({ compact = false, className = "" }) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const current = mounted && META[theme] ? theme : "system";
  const { icon: Icon, label } = META[current];

  const cycle = () => setTheme(ORDER[(ORDER.indexOf(current) + 1) % ORDER.length]);

  return (
    <button
      type="button"
      onClick={cycle}
      disabled={!mounted}
      title={`Theme: ${label}`}
      aria-label={`Theme: ${label}. Switch theme`}
      className={`inline-flex items-center rounded-md border border-border bg-card font-mono text-[10px] uppercase tracking-widest text-muted-foreground hover:text-foreground hover:border-primary transition-colors ${
        compact ? "h-8 w-8 justify-center" : "h-8 gap-1.5 px-2.5"
      } ${className}`}
    >
      {mounted ? (
        <Icon className="w-4 h-4 shrink-0" />
      ) : (
        <span className="w-4 h-4 rounded-sm bg-muted shrink-0" aria-hidden="true" />
      )}
      {!compact && (
        <span className="min-w-[3.25rem] text-left">{mounted ? label : "\u00A0"}</span>
      )}
    </button>
  );
}