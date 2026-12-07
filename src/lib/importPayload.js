// Parsing for the /import page: a NoteMaster hand-off arrives as gzip+base64
// JSON in the URL fragment, and pasted or uploaded text is CSV, TSV or JSON.
import { parseSet } from "@/lib/setFormats";

export const MAX_IMPORT_CARDS = 500;

function base64ToBytes(raw) {
  let s = raw.replace(/-/g, "+").replace(/_/g, "/").replace(/\s+/g, "");
  while (s.length % 4) s += "=";
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export function normalizeCard(c) {
  return {
    front: String(c?.front ?? c?.term ?? c?.question ?? "").trim(),
    back: String(c?.back ?? c?.definition ?? c?.answer ?? "").trim(),
  };
}

/**
 * Decode the {title, cards:[{front, back}]} payload a link carries.
 * Throws with a readable message when the payload is missing or unreadable.
 */
export async function decodeImportPayload(raw) {
  let cleaned = String(raw || "").trim().replace(/^#/, "").replace(/^payload=/, "");
  try {
    cleaned = decodeURIComponent(cleaned);
  } catch {
    /* leave it as-is — base64 needs no decoding */
  }
  if (!cleaned) throw new Error("No set was included in the link.");

  const bytes = base64ToBytes(cleaned);
  let text = "";
  if (typeof DecompressionStream === "function") {
    try {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
      text = await new Response(stream).text();
    } catch {
      /* not gzipped — fall back to plain text */
    }
  }
  if (!text) text = new TextDecoder().decode(bytes);

  const data = JSON.parse(text);
  const list = Array.isArray(data) ? data : data?.cards || [];
  return {
    title: Array.isArray(data) ? "" : String(data?.title || ""),
    cards: list.map(normalizeCard),
  };
}

export function detectFormat(text) {
  const t = (text || "").trim();
  if (t.startsWith("{") || t.startsWith("[")) return "json";
  const firstLine = t.split("\n")[0] || "";
  if (firstLine.includes("\t")) return "tab";
  return "csv";
}

/** Parse a pasted or uploaded block into { title, cards }. Throws if unreadable. */
export function cardsFromText(text) {
  const parsed = parseSet(text, detectFormat(text));
  return {
    title: parsed.title || "",
    cards: (parsed.cards || []).map(normalizeCard),
  };
}

export function blankCardCount(cards) {
  return cards.filter((c) => !c.front.trim() || !c.back.trim()).length;
}