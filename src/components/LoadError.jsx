import React from "react";
import { AlertCircle, RotateCw } from "lucide-react";

/**
 * Shown in place of an empty state when a request failed, so a network problem
 * is never mistaken for genuinely missing data. `onRetry` re-runs the load.
 */
export default function LoadError({
  message = "Couldn't load your decks.",
  onRetry,
  className = "",
}) {
  return (
    <div className={`py-12 text-center border border-dashed border-border rounded-md ${className}`}>
      <AlertCircle className="w-8 h-8 text-muted-foreground mx-auto mb-4" />
      <p className="font-body text-sm text-foreground">{message}</p>
      <p className="mt-1.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        This is usually a brief connection problem, not missing data.
      </p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-5 inline-flex items-center gap-1.5 px-4 py-2.5 border border-border font-mono text-xs uppercase tracking-widest hover:border-primary hover:text-primary transition-colors rounded-md"
        >
          <RotateCw className="w-3.5 h-3.5" /> Retry
        </button>
      )}
    </div>
  );
}