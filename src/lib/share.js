/** Native share sheet when the browser has one, WhatsApp otherwise. */
export function shareMessage(message) {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    navigator.share({ text: message }).catch(() => {});
    return;
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
}