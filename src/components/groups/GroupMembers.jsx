import React, { useEffect, useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { groupAction, groupError } from "@/lib/studyGroups";

export default function GroupMembers({ groupId }) {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    groupAction("members", { groupId })
      .then((data) => {
        if (!cancelled) setMembers(data.members || []);
      })
      .catch((e) => {
        if (!cancelled) setError(groupError(e, "Couldn't load members."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [groupId]);

  return (
    <section className="p-5 bg-card border border-border rounded-xl">
      <h2 className="font-display text-2xl text-foreground">Members</h2>

      {loading ? (
        <div className="py-6 text-center font-mono text-xs uppercase tracking-widest text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin mx-auto mb-2" /> Loading…
        </div>
      ) : error ? (
        <p className="mt-3 font-body text-sm text-destructive">{error}</p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2">
          {members.map((member) => (
            <li
              key={member.user_id}
              className={`inline-flex items-center gap-2 px-3 py-1.5 border rounded-full ${member.is_me ? "border-primary/40 bg-primary/5" : "border-border"
                }`}
            >
              <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-display text-xs font-bold shrink-0">
                {(member.name || "?").charAt(0).toUpperCase()}
              </span>
              <span className="font-body text-sm text-foreground truncate max-w-[12rem]">{member.name}</span>
              {member.is_creator && (
                <span title="Group admin" >
                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-500 shrink-0" aria-label="Group admin" />
                </span>

              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}