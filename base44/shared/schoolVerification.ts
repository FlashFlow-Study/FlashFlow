// Shared helpers for the creator verification flow (school email codes and the
// server-side checklist). Server-side only — never import this from the client.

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

/** A verified school email older than this must be confirmed again. */
export const SCHOOL_EMAIL_MAX_AGE_DAYS = 30;

export const CHECK_PASS = "pass";
export const CHECK_FAIL = "fail";
export const CHECK_UNKNOWN = "unknown";

const DAY_MS = 24 * 60 * 60 * 1000;

// Words that suggest the account belongs to a school or a member of staff.
export const RESERVED_NAME_WORDS = [
  "admin", "administrator", "teacher", "staff", "school", "academy", "college",
  "university", "principal", "headteacher", "headmaster", "moderator", "official", "flashflow",
];

/** Display-name rules, mirroring src/lib/displayName.js on the server. */
export function checkDisplayName(user: any) {
  const name = (user?.display_name || "").toString().trim();
  const emailLocal = (user?.email || "").toString().split("@")[0].trim().toLowerCase();

  if (!name) {
    return { ok: false, detail: "Set a display name on the Account page — 2 to 20 characters." };
  }
  if (name.length < 2 || name.length > 20) {
    return {
      ok: false,
      detail: `The display name is ${name.length} characters — it must be 2 to 20.`,
    };
  }
  if (emailLocal && name.toLowerCase() === emailLocal) {
    return {
      ok: false,
      detail: "The display name can't just be the name in the email address.",
    };
  }
  const words = name.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
  const reserved = words.find((w) => RESERVED_NAME_WORDS.includes(w));
  if (reserved) {
    return {
      ok: false,
      detail: `The display name can't include “${reserved}” — it reads as school staff.`,
    };
  }
  return { ok: true, detail: "The display name is set." };
}

export function normalizeEmail(value) {
  return (value ?? "").toString().trim().toLowerCase();
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

/** True when the address is a consumer mailbox rather than a school domain. */
export function isFreeMailDomain(email) {
  const domain = normalizeEmail(email).split("@")[1] || "";
  if (!domain) return false;
  return FREE_MAIL_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`));
}

// ---- School domain allowlist ----
// A domain is supported when it ends with one of these suffixes, matches one of
// SCHOOL_DOMAINS exactly, or has been approved by an admin (SchoolDomain record).
// Both sides of every comparison are lowercased; domains are stored without a
// leading "@" or "www.".
export const SCHOOL_DOMAIN_SUFFIXES = [
  ".ac.uk", ".sch.uk", ".edu", ".edu.au", ".ac.nz", ".ac.za", ".edu.sg",
  ".school", ".academy", ".k12.", ".org", ".org.uk", ".sch."
];

export const SCHOOL_DOMAINS = ["yarmschool.org"];

/** Lowercase, trimmed domain with any "@" or leading "www." removed. */
export function normalizeDomain(value) {
  return (value ?? "")
    .toString()
    .trim()
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/^www\./, "")
    .replace(/\.+$/, "");
}

export function isValidDomain(value) {
  const domain = normalizeDomain(value);
  if (!domain || domain.length > 100) return false;
  return /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(domain);
}

/** Built-in allowlist (suffixes + exact domains). */
export function isAllowlistedSchoolDomain(domain) {
  const d = normalizeDomain(domain);
  if (!d) return false;
  if (SCHOOL_DOMAINS.includes(d)) return true;
  return SCHOOL_DOMAIN_SUFFIXES.some((suffix) => d.endsWith(suffix));
}

/** Admin-approved domains, read with the service role (case-insensitive exact match). */
export async function isApprovedSchoolDomain(base44, domain) {
  const d = normalizeDomain(domain);
  if (!d) return false;
  const rows = await base44.asServiceRole.entities.SchoolDomain.filter({});
  return (rows || []).some((r) => normalizeDomain(r.domain) === d);
}

/** True when the domain passes either the built-in allowlist or an admin approval. */
export async function isSupportedSchoolDomain(base44, domain) {
  if (isAllowlistedSchoolDomain(domain)) return true;
  return isApprovedSchoolDomain(base44, domain);
}

export async function sha256Hex(input) {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function daysSince(value) {
  if (!value) return null;
  const t = new Date(value).getTime();
  if (Number.isNaN(t)) return null;
  return (Date.now() - t) / DAY_MS;
}

/**
 * Recomputes the creator checklist on the server so a request can never carry
 * client-made claims. Reads use the service role because moderation records are
 * admin-only.
 */
export async function buildChecklist(base44, user, { includeSchoolEmail = false, schoolEmail = "", schoolEmailVerifiedAt = null } = {}) {
  const checks = [];

  if (includeSchoolEmail) {
    checks.push({
      key: "school_email",
      label: "Your school email is verified",
      state: schoolEmailVerifiedAt ? CHECK_PASS : CHECK_FAIL,
      detail: schoolEmailVerifiedAt
        ? `${schoolEmail} · verified ${new Date(schoolEmailVerifiedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`
        : "Verify your school email before submitting.",
    });
  }

  const hasEmail = !!user.email;
  const nameCheck = checkDisplayName(user);
  const profileOk = hasEmail && nameCheck.ok;
  checks.push({
    key: "profile",
    label: "An email address and your own display name",
    state: profileOk ? CHECK_PASS : CHECK_FAIL,
    detail: hasEmail ? nameCheck.detail : "The account has no email address.",
  });

  const age = daysSince(user.created_date);
  const ageOk = age !== null && age >= 7;
  checks.push({
    key: "account_age",
    label: "Account at least 7 days old",
    state: age === null ? CHECK_UNKNOWN : ageOk ? CHECK_PASS : CHECK_FAIL,
    detail:
      age === null
        ? "We couldn't read your account creation date."
        : `Your account is ${Math.floor(age)} day${Math.floor(age) === 1 ? "" : "s"} old.`,
  });

  let publicDecks = null;
  try {
    publicDecks = await base44.asServiceRole.entities.Deck.filter({ created_by_id: user.id, is_public: true });
  } catch {
    publicDecks = null;
  }
  checks.push({
    key: "public_decks",
    label: "At least 5 public decks",
    state: publicDecks === null ? CHECK_UNKNOWN : publicDecks.length >= 5 ? CHECK_PASS : CHECK_FAIL,
    detail:
      publicDecks === null
        ? "We couldn't read your decks."
        : `${publicDecks.length} of 5 public decks.`,
  });

  let cardCount = null;
  if (publicDecks && publicDecks.length) {
    try {
      cardCount = await base44.asServiceRole.entities.Card.count({
        deck_id: { $in: publicDecks.map((d) => d.id) },
      });
    } catch {
      cardCount = null;
    }
  } else if (publicDecks) {
    cardCount = 0;
  }
  checks.push({
    key: "public_cards",
    label: "At least 200 cards across your public decks",
    state: cardCount === null ? CHECK_UNKNOWN : cardCount >= 200 ? CHECK_PASS : CHECK_FAIL,
    detail: cardCount === null ? "We couldn't count your cards." : `${cardCount} of 200 cards.`,
  });

  let flags = null;
  let bans = null;
  try {
    flags = await base44.asServiceRole.entities.ModerationFlag.filter({ user_id: user.id });
  } catch {
    flags = null;
  }
  try {
    bans = await base44.asServiceRole.entities.Ban.filter({ user_id: user.id });
  } catch {
    bans = null;
  }
  const flagged = (flags?.length || 0) > 0 || (bans?.length || 0) > 0;
  checks.push({
    key: "moderation",
    label: "No moderation flags and no bans on your account",
    state: flagged ? CHECK_FAIL : flags === null || bans === null ? CHECK_UNKNOWN : CHECK_PASS,
    detail: flagged
      ? "Your account has a moderation flag or ban on record."
      : flags === null || bans === null
        ? "We couldn't fully check your account history."
        : "No flags or bans on your account.",
  });

  return checks;
}