import React from "react";
import { History } from "lucide-react";

function timeAgo(iso) {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diff) || diff < 60000) return "just now";
  const min = Math.floor(diff / 60000);
  if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} hr ago`;
  const days = Math.floor(hr / 24);
  if (days < 7) return `${days} ${days === 1 ? "day" : "days"} ago`;
  return new Date(iso).toLocaleDateString();
}

/** Quiet status line for the create-set page: draft restored or autosaved. */
export default function DraftNotice({ savedAt, restored, onDiscard }) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border border-blue-200 dark:border-blue-900/50 bg-blue-50/60 dark:bg-blue-950/20 rounded-md">
      <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        <History className="w-3.5 h-3.5 text-primary shrink-0" />
        {restored ? "Restored your unfinished set" : "Draft autosaved"}
        <span className="normal-case tracking-normal text-muted-foreground/80">· {timeAgo(savedAt)}</span>
      </span>
      <button
        type="button"
        onClick={onDiscard}
        className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground hover:text-destructive transition-colors"
      >
        Discard draft
      </button>
    </div>
  );
}