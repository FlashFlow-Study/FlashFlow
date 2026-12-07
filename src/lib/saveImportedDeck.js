import { base44 } from "@/api/base44Client";
import { syncDeckCardsVisibility } from "@/lib/syncCardVisibility";

/**
 * Create an imported set the same way the deck creator does: as the signed-in
 * user, private first, and only made public after the content scan passes.
 * Classroom membership is never set, so an imported set stays a personal set.
 */
export async function saveImportedDeck({ user, title, cards, folderId, isPublic }) {
  const deck = await base44.entities.Deck.create({
    title,
    description: "",
    is_public: false,
    visibility: "private",
    tags: [],
    classroom_members: [],
    folder_id: folderId || undefined,
    owner_user_id: user.id,
    owner_email: user.email,
  });

  await base44.entities.Card.bulkCreate(
    cards.map((c, i) => ({
      deck_id: deck.id,
      front: c.front.trim(),
      back: c.back.trim(),
      order: i,
      orientation: "normal",
      deck_is_public: false,
      deck_classroom_members: [],
    }))
  );

  // Same rule as the normal create path: a set is created private and only
  // becomes public if the content scan comes back clean.
  let flagged = null;
  if (isPublic) {
    try {
      const res = await base44.functions.invoke("moderateDeck", { deck_id: deck.id });
      const verdict = res?.data || {};
      if (verdict.flagged) {
        flagged = verdict;
      } else {
        await base44.entities.Deck.update(deck.id, { is_public: true, visibility: "public" });
        await syncDeckCardsVisibility(deck.id, "public", []);
      }
    } catch {
      /* a failed scan leaves the set private — nothing is lost */
    }
  }

  return { deck, flagged };
}