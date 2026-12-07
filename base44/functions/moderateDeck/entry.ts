import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { AUTO_SUSPEND_THRESHOLD, uniqueFlagKeys } from '../../shared/moderation.ts';

// Content moderation gate for decks going public/unlisted. Scans the deck's
// title, description, all card fronts/backs, and any attached card images
// (term + definition photos) via InvokeLLM for inappropriate material and
// copyrighted content. If flagged, records a ModerationFlag (admin-only
// entity, written through the service role so users can't tamper) and, when
// the user accumulates enough flags, auto-suspends their account pending
// review by creating a Ban with status "pending_review".
export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    let body: any = {};
    try { body = await req.json(); } catch { /* empty body */ }
    const deckId = body?.deck_id;
    if (!deckId) return Response.json({ error: 'deck_id required' }, { status: 400 });

    // Load the deck (user-scoped enforces ownership/visibility), then verify
    // the caller actually owns it before scanning — only the owner triggers
    // a publish, and we don't want to scan on behalf of other users.
    const deck = await base44.entities.Deck.get(deckId);
    if (!deck) return Response.json({ error: 'Deck not found' }, { status: 404 });
    if (deck.created_by_id !== user.id) {
      return Response.json({ error: 'Only the deck owner can request moderation' }, { status: 403 });
    }

    const svc = base44.asServiceRole;

    // Discover listing is the verified-creator gate. Making a set public or
    // unlisted is open to every creator; only the directory needs verification.
    // Every listing path calls this gate, so it holds even if the control is
    // bypassed.
    if (body?.discover === true) {
      const badges = await svc.entities.CreatorBadge.filter({ user_id: user.id }).catch(() => []);
      const verified = user.role === 'admin' || (badges || []).some((b: any) => b.is_verified === true);
      if (!verified) {
        return Response.json(
          {
            blocked: 'verification',
            error:
              'Listing on Discover is for verified creators. You can still make this set public and share the link. Request verification at /verify.',
          },
          { status: 403 }
        );
      }
      if (!(deck.is_public === true || deck.visibility === 'public')) {
        return Response.json(
          { error: 'Make this set public before listing it on Discover.' },
          { status: 400 }
        );
      }
      // It is already public, so the content scan ran when it was published.
      return Response.json({ ok: true, deck_id: deckId, discover_ok: true });
    }

    // A class or group set is private to its members: never public or unlisted.
    if (deck.classroom_id && (body?.visibility === 'public' || body?.visibility === 'unlisted')) {
      return Response.json(
        { error: 'A set shared with a class stays private to its members.' },
        { status: 403 }
      );
    }

    // One event = one flag. Re-scanning the same deck (a user clicking the
    // publish toggle over and over, or reloading and retrying) must never stack
    // flags on the account — only separate decks add up, so three separate
    // events are needed before an account is suspended. The existing open flag
    // is reused, and no new scan or suspension check runs.
    const existingFlags = await svc.entities.ModerationFlag.filter({ user_id: user.id, deck_id: deckId });
    const openFlag = existingFlags.find((f: any) => f.status === 'pending');
    if (openFlag) {
      const counted = uniqueFlagKeys(await svc.entities.ModerationFlag.filter({ user_id: user.id }));
      return Response.json({
        flagged: true,
        category: openFlag.category,
        severity: openFlag.severity,
        reason: openFlag.reason || '',
        suspended: false,
        already_flagged: true,
        pendingCount: counted.length,
      });
    }

    const cards = await base44.entities.Card.filter({ deck_id: deckId }, 'order', 200);

    // Assemble the text content for the model.
    const lines: string[] = [];
    lines.push(`TITLE: ${deck.title || ''}`);
    if (deck.description) lines.push(`DESCRIPTION: ${deck.description}`);
    cards.forEach((c: any, i: number) => {
      lines.push(`CARD ${i + 1} FRONT (term): ${c.front || ''}`);
      lines.push(`CARD ${i + 1} BACK (definition): ${c.back || ''}`);
    });
    const content = lines.join('\n');

    // Collect image URLs from card media so the vision-capable model can scan
    // the photos too.
    const imageUrls: string[] = [];
    cards.forEach((c: any) => {
      if (c.term_image_url) imageUrls.push(c.term_image_url);
      if (c.definition_image_url) imageUrls.push(c.definition_image_url);
    });

    const prompt = `You are a content moderation system for FlashFlow, a flashcard study app used by students and teachers. A user is about to publish a deck publicly. Review the deck content below for policy violations.

Flag ONLY for:
1. INAPPROPRIATE MATERIAL — sexual or explicit content, graphic violence or gore, hate speech or slurs, harassment or bullying of real people, promotion of illegal drugs or weapons, or other content unsuitable for a general educational audience.
2. COPYRIGHTED MATERIAL — verbatim reproduction of substantial copyrighted text (book chapters, song lyrics, movie/TV scripts, full articles), pirated material, or trade secrets.
3. TRADEMARK INFRINGEMENT — unauthorized use of a third party's trademark as if it were the user's own or in a way that implies affiliation/endorsement: protected brand names used deceptively, registered trademarks/slogans marked with ® or ™ that the user does not own (e.g., "I'm lovin' it®"), counterfeits, or logos/slogans reproduced to mislead. A factual, referential mention of a brand (e.g., studying what a company sells, a company's name in a vocabulary term) is acceptable.

Do NOT flag: ordinary educational vocabulary, facts, definitions, user-authored summaries, short quotations used for study, common knowledge, public-domain material, or a brand name used referentially rather than as the user's own mark.

Deck content:
${content}

Return a strict verdict. If the content is acceptable, set flagged=false and category="none". If flagged, name the single most relevant category and explain concisely (one sentence) which part of the content triggered it.`;

    const result: any = await svc.integrations.Core.InvokeLLM({
      prompt,
      file_urls: imageUrls.length ? imageUrls : undefined,
      response_json_schema: {
        type: 'object',
        properties: {
          flagged: { type: 'boolean' },
          category: { type: 'string', enum: ['inappropriate', 'copyright', 'trademark', 'none'] },
          severity: { type: 'string', enum: ['low', 'medium', 'high'] },
          reason: { type: 'string' }
        },
        required: ['flagged', 'category', 'severity', 'reason']
      },
    });

    const verdict = result || {};
    const flagged = !!verdict.flagged;
    const category = verdict.category && verdict.category !== 'none' ? verdict.category : null;

    if (!flagged || !category) {
      return Response.json({ flagged: false, deck_id: deckId });
    }

    // Record the flag via the service role (ModerationFlag is admin-only, so
    // a user-scoped create would be rejected by RLS).
    await svc.entities.ModerationFlag.create({
      deck_id: deckId,
      deck_title: deck.title || '',
      user_id: user.id,
      category,
      severity: verdict.severity || 'medium',
      reason: verdict.reason || '',
      status: 'pending',
      scanned_at: new Date().toISOString(),
      image_urls: imageUrls,
    });

    // Auto-suspend if the user has accumulated too many open flags on separate
    // decks. Only suspend if there isn't already a ban (pending or final) on
    // the account.
    const userFlags = await svc.entities.ModerationFlag.filter({ user_id: user.id, status: 'pending' });
    const pendingCount = uniqueFlagKeys(userFlags).length;
    const existingBans = await svc.entities.Ban.filter({ user_id: user.id });
    let suspended = false;
    if (pendingCount >= AUTO_SUSPEND_THRESHOLD && existingBans.length === 0) {
      await svc.entities.Ban.create({
        user_id: user.id,
        full_name: user.full_name || '',
        email: user.email || '',
        reason: `Auto-suspended pending review: ${pendingCount} content moderation flags on your decks.`,
        banned_date: new Date().toISOString(),
        status: 'pending_review',
        flag_count: pendingCount,
        source: 'auto_moderation',
      });
      suspended = true;
    }

    return Response.json({
      flagged: true,
      category,
      severity: verdict.severity || 'medium',
      reason: verdict.reason || '',
      suspended,
      pendingCount,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}