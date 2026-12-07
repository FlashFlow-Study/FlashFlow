import { base44 } from "@/api/base44Client";

// Study groups are Classroom records with type "group". All reads and writes
// go through the studyGroup backend function so membership is checked on every
// call and no member email ever reaches the browser.

export const GROUP_MODES = [
  { value: "flashcards", label: "Flashcards" },
  { value: "quiz", label: "Practice" },
  { value: "type", label: "Type" },
  { value: "test", label: "Test" },
  { value: "grid", label: "Grid" },
  { value: "speaking", label: "Speaking" },
  { value: "smart", label: "Smart review" },
];

export const modeLabel = (value) =>
  GROUP_MODES.find((m) => m.value === value)?.label || "Study";

export const isGroup = (classroom) => (classroom?.type || "class") === "group";
export const isClass = (classroom) => (classroom?.type || "class") !== "group";

export const inviteLink = (code) =>
  `https://flashflowstudy.com/join?code=${encodeURIComponent(code || "")}`;

export const whatsappLink = (code, name) =>
  `https://wa.me/?text=${encodeURIComponent(
    `Join my study group "${name}" on FlashFlow: ${inviteLink(code)}`
  )}`;

export async function groupAction(action, payload = {}) {
  const res = await base44.functions.invoke("studyGroup", { action, ...payload });
  const data = res?.data || {};
  if (data.error) throw new Error(data.error);
  return data;
}

export const groupError = (e, fallback) =>
  e?.response?.data?.error || e?.data?.error || e?.message || fallback;

export function sessionDate(iso) {
  return new Date(iso).toLocaleString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function relativeWhen(iso) {
  const mins = Math.round((new Date(iso).getTime() - Date.now()) / 60000);
  if (mins <= 0) return "now";
  if (mins < 60) return `in ${mins} min`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `in ${hours} hour${hours === 1 ? "" : "s"}`;
  const days = Math.round(hours / 24);
  if (days < 14) return `in ${days} day${days === 1 ? "" : "s"}`;
  const weeks = Math.round(days / 7);
  return `in ${weeks} week${weeks === 1 ? "" : "s"}`;
}

export function timeAgo(iso) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function ordinal(n) {
  const rest = n % 100;
  if (rest >= 11 && rest <= 13) return `${n}th`;
  const suffix = { 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th";
  return `${n}${suffix}`;
}