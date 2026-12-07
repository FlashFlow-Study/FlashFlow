import React, { useEffect, useState } from "react";
import { Download, X, Share } from "lucide-react";

const DISMISS_KEY = "flashflow-install-dismissed";

/**
 * "Install FlashFlow" banner. Uses the browser's beforeinstallprompt on
 * Chromium, and shows the Share > Add to Home Screen hint on iOS Safari where
 * that event never fires. Dismissal is remembered locally.
 */
export default function InstallBanner() {
  const [promptEvent, setPromptEvent] = useState(null);
  const [visible, setVisible] = useState(false);
  const [iosHint, setIosHint] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (localStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      return;
    }
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
    if (standalone) return;

    const onPrompt = (event) => {
      event.preventDefault();
      setPromptEvent(event);
      setVisible(true);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);

    const ua = navigator.userAgent;
    const isIos =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const isSafari = /Safari/.test(ua) && !/Chrome|CriOS|FxiOS|EdgiOS/.test(ua);
    const timer = isIos && isSafari
      ? setTimeout(() => {
          setIosHint(true);
          setVisible(true);
        }, 3000)
      : null;

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      if (timer) clearTimeout(timer);
    };
  }, []);

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* private mode — just hide it */
    }
    setVisible(false);
  };

  const install = async () => {
    if (!promptEvent) return;
    promptEvent.prompt();
    await promptEvent.userChoice.catch(() => null);
    setPromptEvent(null);
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="mt-4 flex items-start sm:items-center justify-between gap-4 border border-blue-200 dark:border-blue-900/50 bg-card rounded-xl p-4">
      <div className="flex items-start gap-3">
        <span className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
          {iosHint ? <Share className="w-4 h-4 text-primary" /> : <Download className="w-4 h-4 text-primary" />}
        </span>
        <div>
          <p className="font-display text-base text-foreground">Install FlashFlow</p>
          <p className="font-body text-xs text-muted-foreground">
            {iosHint
              ? "Tap Share, then Add to Home Screen to keep FlashFlow on your phone."
              : "Add it to your home screen for one-tap study sessions."}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {!iosHint && (
          <button
            onClick={install}
            className="px-3.5 py-2 bg-primary text-primary-foreground font-mono text-[10px] uppercase tracking-widest rounded-md hover:opacity-90 transition-opacity"
          >
            Add to home screen
          </button>
        )}
        <button
          onClick={dismiss}
          aria-label="Dismiss install banner"
          className="p-1.5 text-muted-foreground hover:text-foreground"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}