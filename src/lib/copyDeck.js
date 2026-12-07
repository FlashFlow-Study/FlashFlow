import { base44 } from "@/api/base44Client";
import { isClassDeck } from "@/lib/deckVisibility";

const BATCH = 50;

export const CLASS_COPY_BLOCKED =
  "This set belongs to a class. Ask the owner to share it with you.";

/**
 * A class or group set may only be copied by its owner, an app admin, or one of
 * its classroom members. Anything else is refused.
 */
export function canCopyDeck(deck, user) {
  if (!isClassDeck(deck)) return true;
  if (!user) return false;
  if (user.role === "admin") return true;
  if ((deck?.owner_user_id || deck?.created_by_id) === user.id) return true;
  return Array.isArray(deck?.classroom_members) && deck.classroom_members.includes(user.id);
}

/**
 * Clone a deck (and its cards) into the signed-in user's own decks.
 * Classroom membership is deliberately not copied: the copy starts private.
 * Cards are created in batches of 50 so large sets don't fail in one request.
 */
export async function copyDeckToMine(deck, user) {
  if (!canCopyDeck(deck, user)) throw new Error(CLASS_COPY_BLOCKED);
  const cards = await base44.entities.Card.filter({ deck_id: deck.id }, "order", 1000);

  const mine = await base44.entities.Deck.filter(
    { created_by_id: user.id },
    "-created_date",
    200
  ).catch(() => []);
  const taken = new Set(mine.map((d) => (d.title || "").trim().toLowerCase()));
  const baseTitle = (deck.title || "").trim();
  const title = taken.has(baseTitle.toLowerCase()) ? `${baseTitle} (copy)` : baseTitle;

  const copy = await base44.entities.Deck.create({
    title,
    description: deck.description || "",
    tags: deck.tags || [],
    visibility: "private",
    is_public: false,
    is_two_languages: !!deck.is_two_languages,
    source_lang: deck.source_lang || "",
    target_lang: deck.target_lang || "",
    owner_user_id: user.id,
    owner_email: user.email,
    classroom_members: [],
  });

  let copied = 0;
  for (let i = 0; i < cards.length; i += BATCH) {
    const batch = cards.slice(i, i + BATCH).map((c, idx) => ({
      deck_id: copy.id,
      front: c.front,
      back: c.back,
      order: c.order ?? i + idx,
      orientation: c.orientation || "normal",
      term_image_url: c.term_image_url || "",
      definition_image_url: c.definition_image_url || "",
      deck_is_public: false,
      deck_classroom_members: [],
    }));
    try {
      await base44.entities.Card.bulkCreate(batch);
      copied += batch.length;
    } catch {
      break;
    }
  }

  return { deck: copy, copied, total: cards.length, partial: copied < cards.length };
}