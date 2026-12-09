import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { countStarsByDeck } from '../../shared/creatorDeckStats.ts';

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
      // Walk every cursor page: a single 5,000-row page silently underreports
      // totals once a creator's stars exceed it (issue #38).
      const rows: any[] = [];
      let cursor: string | null = null;
      for (;;) {
        const page: any = await svc.entities.UserCardStar.filter(
          { deck_id: { $in: ids } },
          { limit: 5000, cursor }
        ).catch(() => null);
        if (!page || !Array.isArray(page.items) || !page.items.length) break;
        rows.push(...page.items);
        if (!page.has_more || !page.next_cursor) break;
        cursor = page.next_cursor;
      }
      countStarsByDeck(rows, stars);
    }

    return Response.json({
      decks: publicDecks.map((d) => ({ deck_id: d.id, stars: stars[d.id] || 0 })),
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}