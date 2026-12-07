import { base44 } from "@/api/base44Client";
import { checkDisplayName } from "@/lib/displayName";

const DAY_MS = 24 * 60 * 60 * 1000;

export const SELF_CERT_LABEL =
  "Your decks are your own work, accurate and school appropriate";

export const CHECK_PASS = "pass";
export const CHECK_FAIL = "fail";
export const CHECK_UNKNOWN = "unknown";

function daysSince(value) {
  if (!value) return null;
  const t = new Date(value).getTime();
  if (Number.isNaN(t)) return null;
  return (Date.now() - t) / DAY_MS;
}

/**
 * Runs the creator verification checks against live data and returns an
 * ordered list of { key, label, state, detail } results. Self-certification
 * (checklist item f) is supplied by the page from the user's checkbox.
 */
export async function runVerificationChecks(user) {
  if (!user?.id) return [];
  const checks = [];

  // a) Email address and a real display name
  const hasEmail = !!user.email;
  const nameCheck = checkDisplayName(user);
  const profileOk = hasEmail && nameCheck.ok;
  checks.push({
    key: "profile",
    label: "An email address and your own display name",
    state: profileOk ? CHECK_PASS : CHECK_FAIL,
    detail: hasEmail ? nameCheck.detail : "Your account has no email address.",
    link: { to: "/account", label: "Fix on your Account page" },
  });

  // b) Account at least 7 days old
  const age = daysSince(user.created_date);
  const ageOk = age !== null && age >= 7;
  checks.push({
    key: "account_age",
    label: "Account at least 7 days old",
    state: age === null ? CHECK_UNKNOWN : ageOk ? CHECK_PASS : CHECK_FAIL,
    detail:
      age === null
        ? "We couldn't read your account creation date."
        : ageOk
          ? `Your account is ${Math.floor(age)} days old.`
          : `Your account is ${Math.floor(age)} day${Math.floor(age) === 1 ? "" : "s"} old — 7 are needed.`,
  });

  // c) At least 2 public decks
  let publicDecks = null;
  try {
    publicDecks = await base44.entities.Deck.filter({ created_by_id: user.id, is_public: true });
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

  // d) At least 200 cards across those public decks
  let cardCount = null;
  if (publicDecks && publicDecks.length) {
    try {
      cardCount = await base44.entities.Card.count({ deck_id: { $in: publicDecks.map((d) => d.id) } });
    } catch {
      cardCount = null;
    }
  }
  checks.push({
    key: "public_cards",
    label: "At least 200 cards across your public decks",
    state: cardCount === null ? CHECK_UNKNOWN : cardCount >= 200 ? CHECK_PASS : CHECK_FAIL,
    detail:
      cardCount === null
        ? "We couldn't count your cards right now. You can still submit your request."
        : `${cardCount} of 200 cards.`,
  });

  // e) No moderation flags and no bans
  let flags = null;
  let bans = null;
  try {
    flags = await base44.entities.ModerationFlag.filter({ user_id: user.id });
  } catch {
    flags = null;
  }
  try {
    bans = await base44.entities.Ban.filter({ user_id: user.id });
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

  // g) Active in the last 30 days
  let lastSession = null;
  try {
    const page = await base44.entities.StudySession.list({ sort: "-created_date", limit: 1 });
    lastSession = page?.items?.[0] || null;
  } catch {
    lastSession = null;
  }
  const activity = [daysSince(user.updated_date), daysSince(lastSession?.created_date)].filter(
    (v) => v !== null
  );
  const recent = activity.length ? Math.min(...activity) : null;
  const activeOk = recent !== null && recent <= 30;
  checks.push({
    key: "activity",
    label: "Active in the last 30 days",
    state: recent === null ? CHECK_UNKNOWN : activeOk ? CHECK_PASS : CHECK_FAIL,
    detail:
      recent === null
        ? "We couldn't read your recent activity."
        : activeOk
          ? "You've been active recently."
          : "Study or update your account to show recent activity.",
  });

  return checks;
}

/** Inserts the self-certification tick as checklist item (f). */
export function withSelfCertification(checks, selfCertified) {
  const ordered = [...checks];
  const item = {
    key: "self_certification",
    label: SELF_CERT_LABEL,
    state: selfCertified ? CHECK_PASS : CHECK_FAIL,
    detail: selfCertified
      ? "You've certified your decks."
      : "Tick the box to certify your decks.",
  };
  const idx = ordered.findIndex((c) => c.key === "activity");
  ordered.splice(idx === -1 ? ordered.length : idx, 0, item);
  return ordered;
}

/** Turns the free-text deck list into deck ids where possible. */
export function resolveDeckEntries(text, decks = []) {
  return (text || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const urlMatch = line.match(/\/deck\/([A-Za-z0-9_-]+)/);
      if (urlMatch) return urlMatch[1];
      const byTitle = decks.find((d) => (d.title || "").toLowerCase() === line.toLowerCase());
      return byTitle ? byTitle.id : line;
    });
}