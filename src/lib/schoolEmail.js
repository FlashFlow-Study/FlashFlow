// Client-side helpers for school email addresses. Kept in step with the
// server's list in base44/shared/schoolVerification.ts — the server remains the
// authority; this only drives hints and the admin warning.

export const FREE_MAIL_DOMAINS = [
  "gmail.com",
  "googlemail.com",
  "hotmail.com",
  "outlook.com",
  "live.com",
  "msn.com",
  "yahoo.com",
  "yahoo.co.uk",
  "icloud.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
  "gmx.com",
  "gmx.net",
  "mail.com",
];

export function normalizeEmail(value) {
  return (value || "").toString().trim().toLowerCase();
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizeEmail(email));
}

export function isFreeMailDomain(email) {
  const domain = normalizeEmail(email).split("@")[1] || "";
  if (!domain) return false;
  return FREE_MAIL_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`));
}

/** Splits an address into its local part and domain for display. */
export function splitEmail(email) {
  const clean = normalizeEmail(email);
  const at = clean.lastIndexOf("@");
  if (at === -1) return { local: clean, domain: "" };
  return { local: clean.slice(0, at), domain: clean.slice(at + 1) };
}