import React, { useState } from "react";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";

const KEY = "flashflow_display_name_prompt";

/** One-line nudge for signed-in users who never set a display name. */
export default function DisplayNameBanner() {
  const { user } = useAuth();
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
  });

  if (!user || user.role === "admin" || dismissed || (user.display_name || "").trim()) return null;

  const dismiss = () => {
    try { localStorage.setItem(KEY, "1"); } catch { /* ignore */ }
    setDismissed(true);
  };

  return (
    <div className="mb-6 flex items-center gap-3 px-4 py-3 border border-blue-200 dark:border-blue-800 bg-blue-50/60 dark:bg-blue-950/20 rounded-md">
      <p className="flex-1 font-body text-sm text-foreground">
        Set a{" "}
        <Link to="/account" className="text-primary underline-offset-4 hover:underline">
          display name
        </Link>{" "}
        so classmates and teachers see your name, not your account username.
      </p>
      <button
        onClick={dismiss}
        aria-label="Dismiss"
        className="p-1 text-muted-foreground hover:text-foreground transition-colors shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}