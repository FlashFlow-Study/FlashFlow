import React, { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import RatingPromptModal, { RATING_PROMPT_CONFIG as PROMPT } from "@/components/RatingPromptModal";

const DAY_MS = 24 * 60 * 60 * 1000;
// At most one prompt per page load.
let promptedThisPageLoad = false;

export default function RatingPromptGate() {
  const { user, ban } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  const close = useCallback(({ dismissed }) => {
    if (dismissed) {
      try {
        localStorage.setItem(PROMPT.DISMISS_STORAGE_KEY, String(Date.now()));
      } catch {
        /* storage may be unavailable; the prompt still closes */
      }
    }
    setOpen(false);
  }, []);

  useEffect(() => {
    if (promptedThisPageLoad || open) return;
    if (!user?.id || ban) return;
    if (user.role === "admin") return;
    if (PROMPT.EXCLUDED_PATH_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return;

    const createdAt = new Date(user.created_date || 0).getTime();
    if (!createdAt || Date.now() - createdAt < PROMPT.DAYS_MIN_ACCOUNT_AGE * DAY_MS) return;

    let dismissedAt = 0;
    try {
      dismissedAt = Number(localStorage.getItem(PROMPT.DISMISS_STORAGE_KEY) || 0);
    } catch {
      /* treat as never dismissed */
    }
    if (dismissedAt && Date.now() - dismissedAt < PROMPT.DISMISS_COOLDOWN_DAYS * DAY_MS) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const existing = await base44.entities.AppFeedback.filter({ user_id: user.id });
        if (cancelled || existing.length > 0) return;
        // Never stack over a dialog that is already open.
        if (document.querySelector('[role="dialog"], [aria-modal="true"]')) return;
        promptedThisPageLoad = true;
        setOpen(true);
      } catch {
        /* if the check fails, stay quiet and try again next visit */
      }
    }, PROMPT.SHOW_DELAY_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [user?.id, user?.role, user?.created_date, ban, pathname, open]);

  if (!open) return null;
  return <RatingPromptModal onClose={close} />;
}