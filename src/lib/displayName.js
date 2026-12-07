// Display-name rules used by creator verification. A real display_name is
// required (the account's full_name is not enough), it must be 2–20 characters,
// can't just repeat the email's local part, and can't claim to be school staff.
// The server runs the same rules in base44/shared/schoolVerification.ts.

export const DISPLAY_NAME_RULE = "2 to 20 characters, your own name";

// Words that suggest the account belongs to a school or a member of staff.
export const RESERVED_NAME_WORDS = [
  "admin",
  "administrator",
  "teacher",
  "staff",
  "school",
  "academy",
  "college",
  "university",
  "principal",
  "headteacher",
  "headmaster",
  "moderator",
  "official",
  "flashflow",
];

function reservedWord(name) {
  const words = (name || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  return words.find((w) => RESERVED_NAME_WORDS.includes(w)) || null;
}

/** Returns { ok, detail } for the user's display name. */
export function checkDisplayName(user) {
  const name = (user?.display_name || "").trim();
  const emailLocal = (user?.email || "").split("@")[0].trim().toLowerCase();

  if (!name) {
    return {
      ok: false,
      detail: "Set a display name on your Account page — 2 to 20 characters.",
    };
  }
  if (name.length < 2 || name.length > 20) {
    return {
      ok: false,
      detail: `Your display name is ${name.length} characters — it must be 2 to 20. Change it on your Account page.`,
    };
  }
  if (emailLocal && name.toLowerCase() === emailLocal) {
    return {
      ok: false,
      detail: "Your display name can't just be the name in your email address. Pick another name on your Account page.",
    };
  }
  const reserved = reservedWord(name);
  if (reserved) {
    return {
      ok: false,
      detail: `Your display name can't include “${reserved}” — it reads as school staff. Use a personal name on your Account page.`,
    };
  }
  return { ok: true, detail: "Your display name is set." };
}