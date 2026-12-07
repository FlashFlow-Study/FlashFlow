// Local autosave for a set that is still being created. The draft is kept on
// the device, per user and per classroom context, so leaving the page by
// accident never loses typed cards.

const PREFIX = "flashflow.deckDraft.v1";

const draftKey = (userId, classroomId) => `${PREFIX}:${userId}:${classroomId || "personal"}`;

export function readDraft(userId, classroomId) {
  if (!userId) return null;
  try {
    const raw = window.localStorage.getItem(draftKey(userId, classroomId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.data ? parsed : null;
  } catch {
    return null;
  }
}

export function writeDraft(userId, classroomId, data) {
  if (!userId) return;
  try {
    window.localStorage.setItem(
      draftKey(userId, classroomId),
      JSON.stringify({ saved_at: new Date().toISOString(), data })
    );
  } catch {
    // Autosave is best effort: blocked or full storage must never break the form.
  }
}

export function clearDraft(userId, classroomId) {
  if (!userId) return;
  try {
    window.localStorage.removeItem(draftKey(userId, classroomId));
  } catch {
    // ignore
  }
}

// A draft is only worth keeping once something has actually been typed.
export function draftHasContent(data) {
  if (!data) return false;
  const text = [data.title, data.description, data.tags, data.notes].some((v) =>
    String(v || "").trim()
  );
  if (text) return true;
  return (data.cards || []).some(
    (c) =>
      String(c?.front || "").trim() ||
      String(c?.back || "").trim() ||
      c?.term_image_url ||
      c?.definition_image_url
  );
}