import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";

const TURNSTILE_SITE_KEY = "0x4AAAAAAFFY-Rli9qa7tCcK";
const TURNSTILE_SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const LOAD_TIMEOUT_MS = 8000;

// The script is fetched once per page load and shared by every gate on screen.
let scriptPromise = null;

function loadTurnstileScript() {
  if (typeof window === "undefined") return Promise.reject(new Error("No browser window"));
  if (window.turnstile) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector("script[data-flashflow-turnstile]");
    const script = existing || document.createElement("script");
    if (!existing) {
      script.src = TURNSTILE_SCRIPT;
      script.async = true;
      script.defer = true;
      script.setAttribute("data-flashflow-turnstile", "true");
    }
    script.addEventListener("load", () => resolve());
    script.addEventListener("error", () => reject(new Error("The Turnstile script failed to load")));
    if (!existing) document.head.appendChild(script);
  }).catch((error) => {
    // Drop the failed attempt so a Retry can start from a clean slate.
    scriptPromise = null;
    const failed = document.querySelector("script[data-flashflow-turnstile]");
    if (failed) failed.remove();
    throw error;
  });

  return scriptPromise;
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("The Turnstile script timed out")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

/**
 * Cloudflare Turnstile widget (explicit render).
 *
 * Props:
 * - action: the Turnstile action this widget collects a token for ("login", "register", "contact", …).
 * - onToken: called with a token string once solved, and with null on expiry, timeout, error or reset.
 * - className: classes for the wrapper (spacing/margins around the widget).
 * - onStatus: called with "loading" | "ready" | "failed" so the host form can tell when the
 *   widget is genuinely unavailable and it may proceed without a token.
 *
 * Ref: `reset()` clears the current token and asks the widget for a fresh one.
 */
const TurnstileGate = forwardRef(function TurnstileGate(
  { action, onToken, onStatus, className = "" },
  ref
) {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const callbacks = useRef({ onToken, onStatus });
  const [status, setStatus] = useState("loading");
  const [attempt, setAttempt] = useState(0);

  // Keep the newest callbacks reachable from the widget without re-rendering it
  // (the host passes inline handlers that change identity on every keystroke).
  useEffect(() => {
    callbacks.current = { onToken, onStatus };
  });

  useEffect(() => {
    callbacks.current.onStatus?.(status);
  }, [status]);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");

    withTimeout(loadTurnstileScript(), LOAD_TIMEOUT_MS)
      .then(() => {
        if (cancelled) return;
        if (!containerRef.current || !window.turnstile) {
          throw new Error("The Turnstile widget did not initialise");
        }
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          action,
          callback: (token) => callbacks.current.onToken?.(token),
          "expired-callback": () => callbacks.current.onToken?.(null),
          "timeout-callback": () => callbacks.current.onToken?.(null),
          "error-callback": () => callbacks.current.onToken?.(null),
        });
        if (!cancelled) setStatus("ready");
      })
      .catch((error) => {
        if (cancelled) return;
        // Blocked network, an offline device or a school filter: say so on
        // screen and let the form continue rather than locking anyone out.
        console.warn(
          "FlashFlow: the security check could not be loaded, so it is not blocking this form —",
          error?.message || error
        );
        setStatus("failed");
        callbacks.current.onToken?.(null);
      });

    return () => {
      cancelled = true;
      if (widgetIdRef.current != null && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // widget already torn down
        }
      }
      widgetIdRef.current = null;
    };
  }, [action, attempt]);

  useImperativeHandle(
    ref,
    () => ({
      reset() {
        callbacks.current.onToken?.(null);
        if (widgetIdRef.current != null && window.turnstile) {
          try {
            window.turnstile.reset(widgetIdRef.current);
          } catch {
            // widget already torn down
          }
        } else {
          setAttempt((n) => n + 1);
        }
      },
    }),
    []
  );

  return (
    <div className={className}>
      <div
        ref={containerRef}
        aria-label="Bot protection"
        className={status === "failed" ? "hidden" : "flex justify-center min-h-[65px]"}
      />
      {status === "failed" && (
        <p className="text-xs text-muted-foreground">
          We could not load the security check.{" "}
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            className="font-medium text-primary underline underline-offset-2 hover:no-underline"
          >
            Retry
          </button>
        </p>
      )}
    </div>
  );
});

export default TurnstileGate;