import React from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, XCircle, AlertCircle, ArrowRight } from "lucide-react";

const STATE_STYLES = {
  pass: { Icon: CheckCircle2, className: "text-positive", text: "Met" },
  fail: { Icon: XCircle, className: "text-destructive", text: "Not yet" },
  unknown: { Icon: AlertCircle, className: "text-amber-500", text: "Could not check" },
};

export function CheckStateIcon({ state, className = "w-4 h-4" }) {
  const { Icon, className: colorClass } = STATE_STYLES[state] || STATE_STYLES.unknown;
  return <Icon className={`${className} ${colorClass} shrink-0`} />;
}

export default function VerificationChecklist({ checks }) {
  return (
    <ul className="mt-5 divide-y divide-slate-200">
      {checks.map((c) => {
        const style = STATE_STYLES[c.state] || STATE_STYLES.unknown;
        return (
          <li key={c.key} className="py-3 flex items-start gap-3">
            <CheckStateIcon state={c.state} className="w-5 h-5 mt-0.5" />
            <div className="min-w-0">
              <p className="font-body text-sm text-foreground">{c.label}</p>
              <p className={`mt-0.5 font-mono text-[10px] uppercase tracking-widest ${
                c.state === "pass" ? "text-positive" : c.state === "fail" ? "text-destructive" : "text-amber-600 dark:text-amber-500"
              }`}>
                {c.state_label || style.text}
                {c.detail ? ` · ${c.detail}` : ""}
              </p>
              {c.link && (
                <Link
                  to={c.link.to}
                  className="mt-1 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-widest text-primary hover:underline"
                >
                  {c.link.label} <ArrowRight className="w-3 h-3" />
                </Link>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}