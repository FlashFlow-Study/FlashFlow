import React from "react";
import { COMPONENT_DETAIL, STATE_LABEL, STATE_STYLE } from "@/lib/statusPage";

export default function ComponentList({ components }) {
  const rows = components || [];

  return (
    <section className="mt-6 border border-border bg-card rounded-xl overflow-hidden">
      <h2 className="px-5 py-3 border-b border-border font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        Components
      </h2>
      <ul>
        {rows.map((c) => (
          <li
            key={c.name}
            className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-border last:border-b-0"
          >
            <div className="min-w-0">
              <p className="font-body text-sm text-foreground">{c.name}</p>
              {COMPONENT_DETAIL[c.name] && (
                <p className="mt-0.5 font-body text-xs text-muted-foreground">
                  {COMPONENT_DETAIL[c.name]}
                </p>
              )}
            </div>
            <span
              className={`shrink-0 inline-flex items-center px-2.5 py-1 rounded-full border font-mono text-[10px] uppercase tracking-widest ${
                STATE_STYLE[c.state] || STATE_STYLE.unknown
              }`}
            >
              {STATE_LABEL[c.state] || STATE_LABEL.unknown}
            </span>
          </li>
        ))}
        {rows.length === 0 && (
          <li className="px-5 py-6 font-body text-sm text-muted-foreground">Checking components…</li>
        )}
      </ul>
    </section>
  );
}