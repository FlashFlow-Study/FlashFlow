import React from "react";
import { Loader2, Send } from "lucide-react";
import { SELF_CERT_LABEL } from "@/lib/verificationChecks";

export default function VerificationRequestForm({
  statement,
  setStatement,
  highlights,
  setHighlights,
  selfCertified,
  setSelfCertified,
  onSubmit,
  submitting,
  error,
  blockedReason,
}) {
  const canSubmit = selfCertified && statement.trim().length > 0 && !submitting && !blockedReason;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) onSubmit();
      }}
      className="mt-5 space-y-5"
    >
      <div>
        <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          Your statement
        </label>
        <textarea
          value={statement}
          onChange={(e) => setStatement(e.target.value.slice(0, 500))}
          maxLength={500}
          rows={4}
          placeholder="What do you create, and why would you like verification?"
          className="mt-1.5 w-full px-4 py-3 bg-background border border-slate-200 font-body text-sm focus:outline-none focus:border-primary rounded-md resize-y"
        />
        <p className="mt-1 text-right font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          {statement.length} / 500
        </p>
      </div>

      <div>
        <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          Decks to highlight (optional)
        </label>
        <textarea
          value={highlights}
          onChange={(e) => setHighlights(e.target.value)}
          rows={3}
          placeholder={"One deck per line — a deck link or its name."}
          className="mt-1.5 w-full px-4 py-3 bg-background border border-slate-200 font-body text-sm focus:outline-none focus:border-primary rounded-md resize-y"
        />
      </div>

      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={selfCertified}
          onChange={(e) => setSelfCertified(e.target.checked)}
          className="mt-0.5 w-4 h-4 accent-[hsl(var(--primary))] shrink-0"
        />
        <span className="font-body text-sm text-muted-foreground">{SELF_CERT_LABEL}</span>
      </label>

      {blockedReason && (
        <p className="font-body text-sm text-amber-600 dark:text-amber-500">{blockedReason}</p>
      )}

      {error && <p className="font-body text-sm text-destructive">{error}</p>}

      <button
        type="submit"
        disabled={!canSubmit}
        className="inline-flex items-center gap-2 px-6 py-2.5 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest disabled:opacity-40 hover:opacity-90 transition-opacity rounded-md"
      >
        {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        Submit request
      </button>
    </form>
  );
}