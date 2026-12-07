import React, { useState } from "react";
import { Copy, Check, LogOut, Trash2, Users } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";

export default function GroupHeader({ group, onLeave, onDelete }) {
  const { user } = useAuth();
  const [copied, setCopied] = useState(false);
  const isCreator = group.created_by_id === user?.id;
  const memberCount = (group.member_user_ids || []).length;

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(group.join_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {group.subject && (
              <span className="text-[10px] font-mono uppercase tracking-widest px-2 py-1 border border-primary/30 text-primary rounded">
                {group.subject}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest px-2 py-1 border border-border text-muted-foreground rounded">
              <Users className="w-3 h-3" /> {memberCount} {memberCount === 1 ? "member" : "members"}
            </span>
          </div>
          <h1 className="mt-3 font-display text-4xl md:text-5xl font-bold text-foreground tracking-tight break-words">
            {group.name}
          </h1>
          {group.description && (
            <p className="mt-2 max-w-xl font-body text-sm text-muted-foreground">{group.description}</p>
          )}
          {group.owner_name && (
            <p className="mt-1 font-mono text-[11px] text-muted-foreground">Started by {group.owner_name}</p>
          )}
        </div>

        {isCreator ? (
          <button
            onClick={onDelete}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-border font-mono text-[11px] uppercase tracking-widest text-destructive hover:border-destructive transition-colors rounded-md"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
        ) : (
          <button
            onClick={onLeave}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-border font-mono text-[11px] uppercase tracking-widest text-muted-foreground hover:border-primary hover:text-primary transition-colors rounded-md"
          >
            <LogOut className="w-3.5 h-3.5" /> Leave
          </button>
        )}
      </div>

      {isCreator && (
        <button
          onClick={copyCode}
          className="mt-4 inline-flex items-center gap-2 px-3 py-2 border border-border font-mono text-[11px] uppercase tracking-widest text-muted-foreground hover:border-primary hover:text-primary transition-colors rounded-md"
        >
          Join code
          <span className="font-mono text-sm tracking-[0.25em] text-foreground">{group.join_code}</span>
          {copied ? <Check className="w-3.5 h-3.5 text-positive" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      )}
    </div>
  );
}