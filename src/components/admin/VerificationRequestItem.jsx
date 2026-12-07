import React from "react";
import { Loader2, Check, X, Mail, CheckCircle2, AlertTriangle } from "lucide-react";
import { CheckStateIcon } from "@/components/verify/VerificationChecklist";
import { isFreeMailDomain, splitEmail } from "@/lib/schoolEmail";

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function VerificationRequestItem({ request, note, onNoteChange, onApprove, onReject, busy }) {
  const checks = request.checklist_snapshot?.checks || [];
  const school = splitEmail(request.school_email || "");
  const freeMailbox = !!request.school_email && isFreeMailDomain(request.school_email);

  return (
    <div className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-body text-sm text-foreground">{request.full_name || "Unnamed"}</p>
          <p className="font-mono text-xs text-muted-foreground break-all">{request.email}</p>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground shrink-0">
          {formatDate(request.created_date)}
        </span>
      </div>

      {request.statement && (
        <p className="mt-3 font-body text-sm text-foreground whitespace-pre-wrap">{request.statement}</p>
      )}

      {request.school_email && (
        <div className="mt-3 p-2.5 border border-border bg-background/60 rounded-md">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Mail className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <span className="font-mono text-[11px] text-foreground break-all">
              {school.local}
              <span
                className={`px-1 rounded-sm ${
                  freeMailbox ? "bg-destructive/15 text-destructive" : "bg-primary/10 text-primary"
                }`}
              >
                @{school.domain}
              </span>
            </span>
            {request.school_email_verified ? (
              <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-widest text-positive">
                <CheckCircle2 className="w-3 h-3" /> Verified
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-widest text-amber-600 dark:text-amber-500">
                <AlertTriangle className="w-3 h-3" /> Not verified
              </span>
            )}
          </div>
          {freeMailbox && (
            <p className="mt-1.5 font-body text-xs text-destructive">
              This is a personal mailbox provider, not a school domain — school access can't be confirmed. Reject
              unless you have another reason to trust it.
            </p>
          )}
        </div>
      )}

      {request.deck_ids?.length > 0 && (
        <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground break-words">
          Highlighted: {request.deck_ids.join(", ")}
        </p>
      )}

      {checks.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {checks.map((c) => (
            <li key={c.key} className="flex items-start gap-2">
              <CheckStateIcon state={c.state} className="w-3.5 h-3.5 mt-0.5" />
              <span className="font-body text-xs text-muted-foreground">{c.label}</span>
            </li>
          ))}
        </ul>
      )}

      <input
        value={note}
        onChange={(e) => onNoteChange(e.target.value)}
        placeholder="Admin note (shown if rejected)…"
        className="mt-3 w-full px-3 py-2 bg-background border border-border font-body text-xs focus:outline-none focus:border-primary rounded-md"
      />

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          onClick={onApprove}
          disabled={busy}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground font-mono text-[10px] uppercase tracking-widest rounded-md hover:opacity-90 disabled:opacity-40"
        >
          {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />} Approve
        </button>
        <button
          onClick={onReject}
          disabled={busy}
          className="inline-flex items-center gap-1.5 px-4 py-2 border border-destructive/40 text-destructive font-mono text-[10px] uppercase tracking-widest rounded-md hover:border-destructive disabled:opacity-40"
        >
          <X className="w-3 h-3" /> Reject
        </button>
      </div>
    </div>
  );
}