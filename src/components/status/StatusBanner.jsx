import React from "react";
import { AlertTriangle, CheckCircle2, HelpCircle, Loader2, RefreshCw, Wrench, XCircle } from "lucide-react";
import { OVERALL_LABEL, OVERALL_TINT } from "@/lib/statusPage";

const ICONS = {
  operational: CheckCircle2,
  maintenance: Wrench,
  partial: AlertTriangle,
  major: XCircle,
  unknown: HelpCircle,
};

export default function StatusBanner({ check, refreshing, onRefresh }) {
  const state = check?.overall || "unknown";
  const Icon = ICONS[state] || HelpCircle;
  const checked = check?.checked_at
    ? new Date(check.checked_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : null;
  const unknowns = (check?.components || []).filter((c) => c.state === "unknown").length;

  return (
    <div className={`border rounded-xl p-5 md:p-6 ${OVERALL_TINT[state]}`}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <Icon className="w-6 h-6 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <h2 className="font-display text-2xl md:text-3xl tracking-tight break-words">
              {OVERALL_LABEL[state]}
            </h2>
            <p className="mt-1 font-mono text-[11px] uppercase tracking-widest opacity-80">
              {checked ? `Last checked ${checked}` : "Last check did not complete"}
              {unknowns > 0 && checked ? " · some checks unavailable" : ""}
            </p>
          </div>
        </div>
        <button
          onClick={onRefresh}
          disabled={refreshing}
          className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 border border-current rounded-md font-mono text-[10px] uppercase tracking-widest hover:bg-background/60 transition-colors disabled:opacity-60 shrink-0"
        >
          {refreshing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          Refresh
        </button>
      </div>
    </div>
  );
}