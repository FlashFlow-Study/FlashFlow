// Pure duplicate-account matching for the Google sign-in guard (issue #40).
// The service role can only LIST user records, so the caller pages through
// every record and hands them here; this helper owns the email matching and
// the earliest-account decision so the logic stays testable outside the
// Base44 function runtime.

export interface UserLike {
  id: string;
  email?: string | null;
  created_date?: string | null;
}

export function findDuplicateMatches(rows: UserLike[], email: string, callerId: string) {
  const matches = (Array.isArray(rows) ? rows : [])
    .filter((u) => String(u.email || "").trim().toLowerCase() === email)
    .sort((a, b) => new Date(a.created_date ?? '').getTime() - new Date(b.created_date ?? '').getTime());

  const original = matches[0] || null;

  return {
    duplicate: matches.length > 1,
    is_original: !!original && original.id === callerId,
    original_created_date: original?.created_date || null,
    account_count: matches.length,
  };
}
