import React, { useEffect, useState } from "react";
import { Loader2, Users } from "lucide-react";
import { base44 } from "@/api/base44Client";

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function ordinal(n) {
  const suffixes = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (suffixes[(v - 20) % 10] || suffixes[v] || suffixes[0]);
}

// Read-only view of every email that owns more than one account, oldest first,
// so the owner can see which record to keep.
export default function DuplicateAccounts() {
  const [groups, setGroups] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const users = await base44.entities.User.list("-created_date", 1000);
        const byEmail = new Map();
        users.forEach((u) => {
          const key = String(u.email || "").trim().toLowerCase();
          if (!key) return;
          if (!byEmail.has(key)) byEmail.set(key, []);
          byEmail.get(key).push(u);
        });
        const dupes = [...byEmail.entries()]
          .filter(([, records]) => records.length > 1)
          .map(([email, records]) => ({
            email,
            records: [...records].sort(
              (a, b) => new Date(a.created_date).getTime() - new Date(b.created_date).getTime()
            ),
          }))
          .sort((a, b) => a.email.localeCompare(b.email));
        setGroups(dupes);
      } catch {
        setGroups([]);
      }
    })();
  }, []);

  return (
    <section className="p-6 border border-border bg-card rounded-xl">
      <div className="flex items-start gap-3">
        <span className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
          <Users className="w-4 h-4 text-primary" />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-2xl text-foreground tracking-tight">Duplicate accounts</h2>
          <p className="mt-1 font-body text-sm text-muted-foreground">
            Emails with more than one account. The oldest is the one to keep. This list is read-only.
          </p>
        </div>
      </div>

      {groups === null ? (
        <div className="py-10 flex items-center justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
        </div>
      ) : groups.length === 0 ? (
        <p className="mt-5 font-body text-sm text-muted-foreground">No duplicate emails found.</p>
      ) : (
        <ul className="mt-5 divide-y divide-border">
          {groups.map((g) => (
            <li key={g.email} className="py-4">
              <p className="font-mono text-xs text-foreground break-all">{g.email}</p>
              <ol className="mt-2 space-y-1">
                {g.records.map((r, i) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                      {ordinal(i + 1)} account
                    </span>
                    <span className="font-body text-sm text-foreground">{formatDate(r.created_date)}</span>
                    {i === 0 && (
                      <span className="font-mono text-[10px] uppercase tracking-widest text-positive">Oldest</span>
                    )}
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}