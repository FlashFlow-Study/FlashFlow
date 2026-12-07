import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Star, Loader2, ExternalLink, Check } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";

// Every number and destination the prompt uses lives here.
export const RATING_PROMPT_CONFIG = {
  DAYS_MIN_ACCOUNT_AGE: 14,
  DISMISS_COOLDOWN_DAYS: 90,
  SHOW_DELAY_MS: 3000,
  PROMPT_VERSION: "v1",
  DISMISS_STORAGE_KEY: "ff_feedback_dismissed_at",
  MAX_TESTIMONIAL: 500,
  MAX_IMPROVEMENT: 1000,
  TRUSTPILOT_URL: "https://uk.trustpilot.com/review/flashflowstudy.com",
  EXCLUDED_PATH_PREFIXES: [
    "/login",
    "/register",
    "/reset-password",
    "/forgot-password",
    "/privacy",
    "/terms",
    "/maintenance",
    "/study",
    "/exam",
  ],
};

const CFG = RATING_PROMPT_CONFIG;

export default function RatingPromptModal({ onClose }) {
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [testimonial, setTestimonial] = useState("");
  const [sharePermission, setSharePermission] = useState(false);
  const [improvement, setImprovement] = useState("");
  const [stage, setStage] = useState("rate"); // rate | followup
  const [noteSaved, setNoteSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const dialogRef = useRef(null);
  const starRefs = useRef([]);
  const returnFocusRef = useRef(null);

  const close = useCallback((dismissed = false) => onClose({ dismissed }), [onClose]);

  // Escape to close, focus in and back out again, and no permanent scroll lock.
  useEffect(() => {
    returnFocusRef.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => starRefs.current[0]?.focus(), 0);
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      const previous = returnFocusRef.current;
      if (previous && typeof previous.focus === "function") previous.focus();
    };
  }, [close]);

  const moveRating = (value) => {
    const next = Math.min(5, Math.max(1, value));
    setRating(next);
    starRefs.current[next - 1]?.focus();
  };

  const onStarKeyDown = (event) => {
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault();
      moveRating(rating ? rating + 1 : 1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault();
      moveRating(rating ? rating - 1 : 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      moveRating(1);
    } else if (event.key === "End") {
      event.preventDefault();
      moveRating(5);
    }
  };

  const trapTab = (event) => {
    if (event.key !== "Tab") return;
    const nodes = dialogRef.current?.querySelectorAll(
      'button:not([disabled]), [href], textarea, input, select, [tabindex]:not([tabindex="-1"])'
    );
    const list = nodes ? Array.from(nodes).filter((n) => n.offsetParent !== null) : [];
    if (!list.length) return;
    const first = list[0];
    const last = list[list.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const submit = async () => {
    if (!rating || saving) return;
    setSaving(true);
    setError("");
    try {
      await base44.functions.invoke("saveAppFeedback", {
        rating,
        testimonial: testimonial.trim(),
        share_permission: sharePermission,
        prompt_version: CFG.PROMPT_VERSION,
      });
      // One shared path for every score: the same follow-up and the same ask.
      setStage("followup");
    } catch (e) {
      setError(e?.response?.data?.error || "Couldn't send that. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const submitImprovement = async () => {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await base44.functions.invoke("saveAppFeedback", {
        rating,
        improvement_note: improvement.trim(),
        prompt_version: CFG.PROMPT_VERSION,
      });
      setNoteSaved(true);
    } catch (e) {
      setError(e?.response?.data?.error || "Couldn't send that. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const starRow = (
    <div
      role="radiogroup"
      aria-label="Rating"
      className="mt-5 flex items-center gap-1.5"
      onKeyDown={onStarKeyDown}
      onMouseLeave={() => setHovered(0)}
    >
      {[1, 2, 3, 4, 5].map((value) => {
        const active = value <= (hovered || rating);
        return (
          <button
            key={value}
            ref={(el) => { starRefs.current[value - 1] = el; }}
            type="button"
            role="radio"
            aria-checked={rating === value}
            aria-label={`Rate ${value} star${value === 1 ? "" : "s"}`}
            tabIndex={rating ? (rating === value ? 0 : -1) : value === 1 ? 0 : -1}
            onClick={() => setRating(value)}
            onMouseEnter={() => setHovered(value)}
            className="p-1 rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Star
              className={`w-8 h-8 ${active ? "fill-current text-primary" : "text-muted-foreground"}`}
              strokeWidth={1.5}
            />
          </button>
        );
      })}
    </div>
  );

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ff-rating-title"
        onKeyDown={trapTab}
        className="w-full max-w-[440px] max-h-[90vh] overflow-y-auto border border-border bg-card text-card-foreground rounded-lg shadow-xl p-6"
      >
        {stage === "rate" && (
          <>
            <h2 id="ff-rating-title" className="font-display text-2xl font-bold text-foreground tracking-tight">
              Are you enjoying FlashFlow?
            </h2>
            <p className="mt-2 font-body text-sm text-muted-foreground leading-relaxed">
              You've been using FlashFlow for a couple of weeks. A quick honest answer helps a lot.
            </p>

            {starRow}

            {rating > 0 && (
              <div className="mt-5 space-y-3">
                <div>
                  <label htmlFor="ff-testimonial" className="font-body text-sm text-foreground">
                    Anything you'd like to add?
                  </label>
                  <textarea
                    id="ff-testimonial"
                    value={testimonial}
                    onChange={(e) => setTestimonial(e.target.value)}
                    maxLength={CFG.MAX_TESTIMONIAL}
                    rows={3}
                    placeholder="Optional"
                    className="mt-2 w-full px-3 py-2 bg-background border border-border font-body text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary rounded-md resize-y"
                  />
                  <p className="mt-1 text-right font-mono text-[10px] tracking-widest text-muted-foreground">
                    {testimonial.length}/{CFG.MAX_TESTIMONIAL}
                  </p>
                </div>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sharePermission}
                    onChange={(e) => setSharePermission(e.target.checked)}
                    className="mt-0.5 w-4 h-4 shrink-0 accent-[hsl(var(--primary))]"
                  />
                  <span className="font-body text-xs leading-snug text-muted-foreground">
                    You can quote this on FlashFlow with my first name only.
                  </span>
                </label>
              </div>
            )}

            {error && <p className="mt-3 font-body text-sm text-destructive">{error}</p>}

            <Button
              type="button"
              onClick={submit}
              disabled={!rating || saving}
              className="mt-5 w-full h-11 font-mono text-xs uppercase tracking-widest"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />}
              Send feedback
            </Button>

            <div className="mt-3 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => close(false)}
                className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground hover:text-foreground"
              >
                Not now
              </button>
              <button
                type="button"
                onClick={() => close(true)}
                className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground/80 underline hover:text-foreground"
              >
                Don't ask again
              </button>
            </div>

            <p className="mt-4 border-t border-border pt-3 font-body text-[11px] leading-relaxed text-muted-foreground">
              Your feedback is private. Nothing here is published unless you tick the permission box.
            </p>
          </>
        )}

        {stage === "followup" && (
          <>
            <h2 id="ff-rating-title" className="font-display text-2xl font-bold text-foreground tracking-tight">
              Thank you
            </h2>
            <p className="mt-2 font-body text-sm text-muted-foreground leading-relaxed">
              {rating >= 4
                ? "That made our day."
                : "Thanks for being straight with us. Anything we should fix?"}
            </p>

            <textarea
              value={improvement}
              onChange={(e) => setImprovement(e.target.value)}
              maxLength={CFG.MAX_IMPROVEMENT}
              rows={4}
              placeholder="Optional"
              aria-label="What would you change?"
              className="mt-4 w-full px-3 py-2 bg-background border border-border font-body text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary rounded-md resize-y"
            />
            <p className="mt-1 text-right font-mono text-[10px] tracking-widest text-muted-foreground">
              {improvement.length}/{CFG.MAX_IMPROVEMENT}
            </p>

            {error && <p className="mt-3 font-body text-sm text-destructive">{error}</p>}

            <Button
              type="button"
              variant="outline"
              onClick={submitImprovement}
              disabled={saving || noteSaved || !improvement.trim()}
              className="mt-1 w-full h-11 font-mono text-xs uppercase tracking-widest"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />}
              {noteSaved ? (
                <>
                  <Check className="w-3.5 h-3.5 mr-2" /> Saved
                </>
              ) : (
                "Send"
              )}
            </Button>

            <a
              href={CFG.TRUSTPILOT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex w-full items-center justify-center gap-2 px-4 py-3 border border-border font-mono text-xs uppercase tracking-widest text-foreground hover:border-primary rounded-md"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Rate us on Trustpilot
            </a>

            <div className="mt-3 text-center">
              <button
                type="button"
                onClick={() => close(false)}
                className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground hover:text-foreground"
              >
                Close
              </button>
            </div>
          </>
        )}


      </div>
    </div>,
    document.body
  );
}