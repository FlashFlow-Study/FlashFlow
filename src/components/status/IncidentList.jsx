import React from "react";
import {
  SEVERITY_LABEL,
  SEVERITY_STYLE,
  UPDATE_STATUS_LABEL,
  UPDATE_STATUS_STYLE,
  relativeTime,
} from "@/lib/statusPage";

function UpdateRow({ update }) {
  const resolved = update.status === "resolved";
  const stamp = update.published_at || update.created_date;

  return (
    <li className="px-5 py-4 border-b border-border last:border-b-0">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full border font-mono text-[9px] uppercase tracking-widest ${
            UPDATE_STATUS_STYLE[update.status] || UPDATE_STATUS_STYLE.investigating
          }`}
        >
          {UPDATE_STATUS_LABEL[update.status] || update.status}
        </span>
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full border font-mono text-[9px] uppercase tracking-widest ${
            SEVERITY_STYLE[update.severity] || SEVERITY_STYLE.minor
          }`}
        >
          {SEVERITY_LABEL[update.severity] || update.severity}
        </span>
        <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          {update.component || "All components"}
        </span>
      </div>

      <h3 className="mt-2 font-display text-lg text-foreground tracking-tight break-words">{update.title}</h3>
      {update.body && (
        <p className="mt-1 font-body text-sm text-muted-foreground whitespace-pre-line break-words">{update.body}</p>
      )}
      <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        {relativeTime(stamp)}
        {resolved && update.resolved_at ? ` · resolved ${relativeTime(update.resolved_at)}` : ""}
      </p>
    </li>
  );
}

export default function IncidentList({ incidents }) {
  if (!incidents) {
    return (
      <section className="mt-6 border border-border bg-card rounded-xl px-5 py-6 font-body text-sm text-muted-foreground">
        Loading incidents…
      </section>
    );
  }

  if (!incidents.length) {
    return (
      <section className="mt-6 border border-dashed border-border rounded-xl px-5 py-10 text-center">
        <p className="font-body text-sm text-muted-foreground">No incidents reported.</p>
      </section>
    );
  }

  const open = incidents.filter((i) => i.status !== "resolved");
  const resolved = incidents.filter((i) => i.status === "resolved");

  return (
    <div className="mt-6 space-y-6">
      {open.length > 0 && (
        <section className="border border-border bg-card rounded-xl overflow-hidden">
          <h2 className="px-5 py-3 border-b border-border font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Open incidents
          </h2>
          <ul>{open.map((u) => <UpdateRow key={u.id} update={u} />)}</ul>
        </section>
      )}

      {resolved.length > 0 && (
        <section className="border border-border bg-card rounded-xl overflow-hidden">
          <h2 className="px-5 py-3 border-b border-border font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Past incidents
          </h2>
          <ul>{resolved.map((u) => <UpdateRow key={u.id} update={u} />)}</ul>
        </section>
      )}
    </div>
  );
}