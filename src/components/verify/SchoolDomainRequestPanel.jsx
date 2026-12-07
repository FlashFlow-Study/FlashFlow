import React, { useEffect, useState } from "react";
import { Globe2, Loader2, Send } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";

const labelClass = "font-mono text-[10px] uppercase tracking-widest text-muted-foreground";
const inputClass =
  "mt-1.5 w-full px-4 py-2.5 bg-background border border-slate-200 font-body text-sm focus:outline-none focus:border-primary rounded-md";

/**
 * Shown when the typed school domain is not supported yet: offers to ask an admin
 * to add it. A pending request for the same domain replaces the form with the
 * "request sent" state.
 */
export default function SchoolDomainRequestPanel({ domain }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [schoolName, setSchoolName] = useState("");
  const [domainValue, setDomainValue] = useState(domain || "");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    setDomainValue(domain || "");
  }, [domain]);

  useEffect(() => {
    if (!user?.id || !domain) {
      setChecking(false);
      return undefined;
    }
    let cancelled = false;
    setChecking(true);
    base44.entities.SchoolDomainRequest
      .filter({ user_id: user.id, domain, status: "pending" }, { limit: 1 })
      .then((page) => {
        if (!cancelled) setSent((page?.items?.length || 0) > 0);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, domain]);

  const submit = async () => {
    setSending(true);
    setError("");
    try {
      const res = await base44.functions.invoke("requestSchoolDomain", {
        school_name: schoolName.trim(),
        domain: domainValue.trim(),
        note: note.trim(),
      });
      if (res.data?.request || res.data?.already_pending) setSent(true);
    } catch (e) {
      setError(e.response?.data?.error || "Couldn't send your request. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="mt-6 p-6 border border-slate-200 bg-card rounded-md">
      <div className="flex items-start gap-3">
        <span className="w-9 h-9 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
          <Globe2 className="w-4 h-4 text-primary" />
        </span>
        <div className="min-w-0">
          <p className="font-body text-sm text-foreground">
            Your school's domain is not on our list yet.
          </p>
          {!sent && !checking && (
            <button
              type="button"
              onClick={() => setOpen((prev) => !prev)}
              className="mt-1 font-mono text-xs uppercase tracking-widest text-primary hover:underline"
            >
              Request your school's addition
            </button>
          )}
        </div>
      </div>

      {sent ? (
        <p className="mt-3 font-body text-sm text-positive">
          Request sent. An admin will review your school's domain.
        </p>
      ) : open ? (
        <div className="mt-4 max-w-md">
          <label className={labelClass}>School name</label>
          <input
            value={schoolName}
            onChange={(e) => setSchoolName(e.target.value.slice(0, 120))}
            placeholder="Oakfield Secondary School"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            className={inputClass}
          />

          <label className={`${labelClass} block mt-4`}>School domain</label>
          <input
            value={domainValue}
            onChange={(e) => setDomainValue(e.target.value.slice(0, 100))}
            placeholder="yourschool.org"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            className={inputClass}
          />

          <label className={`${labelClass} block mt-4`}>Note (optional)</label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 500))}
            rows={3}
            placeholder="Anything an admin should know about your school…"
            className={`${inputClass} resize-none`}
          />

          {error && <p className="mt-3 font-body text-sm text-destructive">{error}</p>}

          <button
            type="button"
            onClick={submit}
            disabled={sending || !schoolName.trim() || !domainValue.trim()}
            className="mt-3 inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest disabled:opacity-40 hover:opacity-90 transition-opacity rounded-md"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Send request
          </button>
        </div>
      ) : null}
    </section>
  );
}