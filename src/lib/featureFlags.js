/**
 * Early-access feature flags.
 *
 * Every feature defaults to open to everyone (`verifiedOnly: false`), so nothing
 * changes today. Flip a flag to true to make that feature verified-only: only
 * verified creators (and admins, who count as verified) see it.
 */
export const FEATURE_FLAGS = {
  live: { label: "Live games", verifiedOnly: false },
  examPractice: { label: "Exam practice", verifiedOnly: false },
};

/** True when the feature is available to this viewer. Unknown keys stay open. */
export function isFeatureOpen(key, isVerified) {
  const flag = FEATURE_FLAGS[key];
  if (!flag) return true;
  return !flag.verifiedOnly || !!isVerified;
}