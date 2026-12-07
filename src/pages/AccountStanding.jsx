import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, ShieldAlert, AlertTriangle, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSeo } from "@/lib/useSeo";

const CATEGORY_LABEL = {
  inappropriate: "Inappropriate material",
  copyright: "Copyrighted material",
  trademark: "Trademark issue",
};

const STATUS_STYLE = {
  pending: "text-amber-600 border-amber-300 dark:border-amber-700",
  upheld: "text-destructive border-destructive/40",
  dismissed: "text-muted-foreground border-border",
};

const STATUS_LABEL = {
  pending: "Under review",
  upheld: "Upheld",
  dismissed: "Dismissed",
};

function formatDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export default function AccountStanding() {
  useSeo("Account standing — FlashFlow", "See your FlashFlow account standing: how many moderation flags you've received and how close you are to a suspension.");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await base44.functions.invoke("getAccountStanding", {});
        if (!cancelled) setData(res?.data || null);
      } catch (e) {
        if (!cancelled) setError(e.response?.data?.error || "Couldn't load your account standing.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 md:px-8 py-16 flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading your standing…
      </div>
    );
  }

  const threshold = data?.threshold || 3;
  const counted = data?.counted || 0;
  const remaining = data?.remaining ?? Math.max(0, threshold - counted);
  const flags = data?.flags || [];
  const ban = data?.ban;
  const suspended = ban && ban.status !== "banned";
  const bad = counted > 0;

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-8 py-10">
      <h1 className="font-display text-4xl md:text-5xl font-bold text-foreground tracking-tight">Account standing</h1>
      <p className="mt-2 font-mono text-xs uppercase tracking-widest text-muted-foreground">
        Moderation flags & suspension risk
      </p>

      {error ? (
        <p className="mt-8 font-body text-sm text-destructive">{error}</p>
      ) : (
        <>
          <section
            className={`mt-8 p-6 border rounded-md bg-card ${
              suspended ? "border-destructive/40" : bad ? "border-amber-300 dark:border-amber-700" : "border-slate-200 dark:border-slate-800"
            }`}
          >
            <div className="flex items-start gap-3">
              {suspended ? (
                <ShieldAlert className="w-6 h-6 text-destructive shrink-0" />
              ) : bad ? (
                <AlertTriangle className="w-6 h-6 text-amber-500 shrink-0" />
              ) : (
                <ShieldCheck className="w-6 h-6 text-positive shrink-0" />
              )}
              <div>
                <p className="font-display text-2xl text-foreground">
                  {suspended ? "Suspended pending review" : counted === 0 ? "Good standing" : `${remaining} flag${remaining === 1 ? "" : "s"} away from a suspension`}
                </p>
                <p className="mt-2 font-body text-sm text-muted-foreground">
                  {suspended
                    ? "An administrator is reviewing your account. You can still sign in to download your data."
                    : `${counted} of ${threshold} moderation flags on your account. Reaching ${threshold} on ${threshold} separate sets suspends the account pending review.`}
                </p>
              </div>
            </div>

            <div className="mt-6">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                <span>Flags counted</span>
                <span>{counted} / {threshold}</span>
              </div>
              <div className="mt-2 h-2 w-full bg-secondary rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all ${suspended ? "bg-destructive" : bad ? "bg-amber-500" : "bg-positive"}`}
                  style={{ width: `${Math.min(100, (counted / threshold) * 100)}%` }}
                />
              </div>
            </div>

            <p className="mt-5 font-body text-xs text-muted-foreground leading-relaxed">
              One set can only produce one flag, no matter how many times you try to publish it. Only
              separate sets count — and a flag an administrator dismisses stops counting.
            </p>
          </section>

          {ban && (
            <section className="mt-6 p-6 border border-destructive/40 bg-card rounded-md">
              <h2 className="font-display text-2xl text-foreground">Account action</h2>
              <p className="mt-2 font-body text-sm text-muted-foreground">{ban.reason || "An action was taken on your account."}</p>
              <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                {ban.status === "pending_review" ? "Pending review" : "Banned"}
                {ban.banned_date ? ` · ${formatDate(ban.banned_date)}` : ""}
              </p>
            </section>
          )}

          <section className="mt-6">
            <div className="flex items-end justify-between mb-4">
              <h2 className="font-display text-2xl font-bold text-foreground">Your flags</h2>
              <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                {flags.length} total
              </span>
            </div>

            {flags.length === 0 ? (
              <div className="p-8 border border-dashed border-slate-200 dark:border-slate-800 rounded-md text-center">
                <ShieldCheck className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
                <p className="font-body text-sm text-muted-foreground">You haven't received any moderation flags.</p>
              </div>
            ) : (
              <ul className="space-y-3">
                {flags.map((f) => (
                  <li key={f.id} className="p-5 border border-slate-200 dark:border-slate-800 bg-card rounded-md">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        {f.deck_id ? (
                          <Link to={`/deck/${f.deck_id}`} className="font-display text-lg text-foreground hover:text-primary break-words">
                            {f.deck_title || "Untitled set"}
                          </Link>
                        ) : (
                          <p className="font-display text-lg text-foreground">{f.deck_title || "Untitled set"}</p>
                        )}
                        <p className="mt-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                          {CATEGORY_LABEL[f.category] || "Policy issue"}
                          {f.severity ? ` · ${f.severity} severity` : ""}
                          {f.scanned_at ? ` · ${formatDate(f.scanned_at)}` : ""}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 font-mono text-[9px] uppercase tracking-widest border rounded px-2 py-1 ${
                          STATUS_STYLE[f.status] || STATUS_STYLE.pending
                        }`}
                      >
                        {STATUS_LABEL[f.status] || "Under review"}
                      </span>
                    </div>
                    {f.reason && <p className="mt-3 font-body text-sm text-muted-foreground">{f.reason}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <p className="mt-8 font-body text-sm text-muted-foreground">
            Questions about a flag? Read our{" "}
            <Link to="/terms" className="text-primary hover:underline">terms</Link> or{" "}
            <Link to="/contact" className="text-primary hover:underline">contact us</Link>.
          </p>
        </>
      )}
    </div>
  );
}