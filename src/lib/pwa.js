/**
 * Registers the offline shell service worker in production only.
 * Realtime and game routes are skipped: live sessions poll the platform API,
 * which the worker never intercepts, but registering there is pointless.
 */
export function registerServiceWorker() {
  if (typeof window === "undefined") return;
  if (!import.meta.env.PROD) return;
  if (!("serviceWorker" in navigator)) return;

  const path = window.location.pathname;
  if (path.startsWith("/live")) return;

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* offline support is a bonus — never break the app for it */
    });
  });
}