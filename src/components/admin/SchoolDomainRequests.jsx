import React, { useEffect, useState } from "react";
import { Check, Loader2, X } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Admin queue for school domains users have asked to have added. Approving
 * creates the SchoolDomain record, so the domain works immediately.
 */
export default function SchoolDomainRequests() {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    base44.entities.SchoolDomainRequest
      .filter({ status: "pending" }, { sort: "-created_date", limit: 100 })
      .then((page) => {
        if (!cancelled) setRequests(page.items || []);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const today = () => new Date().toISOString().slice(0, 10);

  const approve = async (req) => {
    setBusy(req.id);
    setError("");
    try {
      await base44.entities.SchoolDomain.create({
        domain: (req.domain || "").toLowerCase(),
        note: req.note || "",
        added_by: user?.full_name || user?.email || "",
      });
      await base44.entities.SchoolDomainRequest.update(req.id, {
        status: "approved",
        reviewed_date: today(),
        reviewed_by: user?.id || "",
      });
      setRequests((prev) => prev.filter((r) => r.id !== req.id));
    } catch (e) {
      setError(e?.response?.data?.error || "Couldn't approve that request. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  const reject = async (req) => {
    setBusy(req.id);
    setError("");
    try {
      await base44.entities.SchoolDomainRequest.update(req.id, {
        status: "rejected",
        reviewed_date: today(),
        reviewed_by: user?.id || "",
      });
      setRequests((prev) => prev.filter((r) => r.id !== req.id));
    } catch (e) {
      setError(e?.response?.data?.error || "Couldn't reject that request. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="mt-8">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl text-foreground">School domain requests</h2>
        <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          {requests.length} pending
        </span>
      </div>

      <div className="mt-4 divide-y divide-border border border-border rounded-md">
        {loading ? (
          <div className="py-10 flex items-center justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-primary" />
          </div>
        ) : (
          requests.map((req) => (
            <div key={req.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-body text-sm text-foreground">{req.school_name || "Unnamed school"}</p>
                  <p className="font-mono text-xs text-primary break-all">@{req.domain}</p>
                  <p className="mt-1 font-mono text-[11px] text-muted-foreground break-all">
                    {req.requester_email || "—"}
                  </p>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground shrink-0">
                  {formatDate(req.created_date)}
                </span>
              </div>

              {req.note && (
                <p className="mt-2 font-body text-sm text-foreground whitespace-pre-wrap">{req.note}</p>
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  onClick={() => approve(req)}
                  disabled={busy === req.id}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground font-mono text-[10px] uppercase tracking-widest rounded-md hover:opacity-90 disabled:opacity-40"
                >
                  {busy === req.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}{" "}
                  Approve
                </button>
                <button
                  onClick={() => reject(req)}
                  disabled={busy === req.id}
                  className="inline-flex items-center gap-1.5 px-4 py-2 border border-destructive/40 text-destructive font-mono text-[10px] uppercase tracking-widest rounded-md hover:border-destructive disabled:opacity-40"
                >
                  <X className="w-3 h-3" /> Reject
                </button>
              </div>
            </div>
          ))
        )}
        {!loading && !requests.length && (
          <p className="p-6 text-center font-body text-sm text-muted-foreground">
            No pending school domain requests.
          </p>
        )}
      </div>

      {error && <p className="mt-3 font-body text-sm text-destructive">{error}</p>}
    </section>
  );
}