// Shared vocabulary for the public status page and the admin posting form.
// Component states themselves are derived server-side by the statusCheck
// function, so the browser only renders what it is told.

export const STATUS_COMPONENTS = [
  "Web app and navigation",
  "Decks and cards",
  "Study modes",
  "Smart review",
  "Live games",
  "Exam practice",
  "Classrooms and groups",
  "Sign in and accounts",
  "Email delivery",
];

// One line per component saying exactly what it covers, so a reader can tell
// whether a degraded component affects them. Keep in step with the COMPONENTS
// list in the statusCheck function.
export const COMPONENT_DETAIL = {
  "Web app and navigation": "Pages, routing, search and loading",
  "Decks and cards": "Creating, editing and importing sets",
  "Study modes": "Flashcards, practice, type, test and grid",
  "Smart review": "Spaced-repetition queue and due counts",
  "Live games": "Hosting and joining live rounds",
  "Exam practice": "Mock exam questions and marking",
  "Classrooms and groups": "Classes, groups and assignments",
  "Sign in and accounts": "Sign-up, login, profiles and verification",
  "Email delivery": "Verification codes, invites and notifications",
};

export const STATE_LABEL = {
  operational: "Operational",
  maintenance: "Maintenance",
  partial: "Partial outage",
  major: "Major outage",
  unknown: "Unknown",
};

export const STATE_STYLE = {
  operational: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
  maintenance: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
  partial: "bg-orange-500/15 text-orange-700 dark:text-orange-400 border-orange-500/30",
  major: "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30",
  unknown: "bg-muted text-muted-foreground border-border",
};

export const OVERALL_LABEL = {
  operational: "All systems operational",
  maintenance: "Maintenance in progress",
  partial: "Partial outage",
  major: "Major outage",
  unknown: "Status unavailable",
};

export const OVERALL_TINT = {
  operational: "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
  maintenance: "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300",
  partial: "border-orange-500/40 bg-orange-500/10 text-orange-800 dark:text-orange-300",
  major: "border-red-500/40 bg-red-500/10 text-red-800 dark:text-red-300",
  unknown: "border-border bg-muted text-foreground",
};

export const UPDATE_STATUS_LABEL = {
  investigating: "Investigating",
  identified: "Identified",
  monitoring: "Monitoring",
  resolved: "Resolved",
};

export const UPDATE_STATUS_STYLE = {
  investigating: "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30",
  identified: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
  monitoring: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/30",
  resolved: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
};

export const SEVERITY_LABEL = {
  minor: "Minor",
  major: "Major",
  critical: "Critical",
};

export const SEVERITY_STYLE = {
  minor: "bg-muted text-muted-foreground border-border",
  major: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
  critical: "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30",
};

/** The shape the page shows when the live check could not run. */
export function fallbackCheck() {
  return {
    ok: false,
    checked_at: null,
    maintenance: null,
    overall: "unknown",
    components: STATUS_COMPONENTS.map((name) => ({ name, state: "unknown" })),
  };
}

export function relativeTime(iso) {
  if (!iso) return "";
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} minute${mins === 1 ? "" : "s"} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}