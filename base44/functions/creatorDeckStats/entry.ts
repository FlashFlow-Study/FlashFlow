import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Per-deck star counts for a creator's public decks. Star records are private to
// the person who gave them, so the totals are counted here with the service role.
// Only public, non-classroom decks of the given creator are included.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const userId = (body?.user_id || '').toString();
    if (!userId) return Response.json({ error: 'user_id is required' }, { status: 400 });

    const svc = base44.asServiceRole;
    const decks = await svc.entities.Deck.filter(
      { created_by_id: userId, is_public: true },
      '-created_date',
      200
    );
    const publicDecks = (decks || []).filter((d) => !d.classroom_id);
    const ids = publicDecks.map((d) => d.id);
    const stars = {};
    if (ids.length) {
      const rows = await svc.entities.UserCardStar.filter({ deck_id: { $in: ids } }, undefined, 5000).catch(() => []);
      (rows || []).forEach((r) => {
        if (r.deck_id) stars[r.deck_id] = (stars[r.deck_id] || 0) + 1;
      });
    }

    return Response.json({
      decks: publicDecks.map((d) => ({ deck_id: d.id, stars: stars[d.id] || 0 })),
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}