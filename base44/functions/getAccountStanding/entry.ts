import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { AUTO_SUSPEND_THRESHOLD, uniqueFlagKeys } from '../../shared/moderation.ts';

// Returns the signed-in user's own moderation standing: how many separate
// content events (distinct decks) are counted against the suspension
// threshold, the history of flags, and any ban on the account. ModerationFlag
// is admin-only, so this reads through the service role and returns only the
// caller's own rows and only the fields they need.
export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const svc = base44.asServiceRole;
    const [flags, bans] = await Promise.all([
      svc.entities.ModerationFlag.filter({ user_id: user.id }, '-scanned_at', 200),
      svc.entities.Ban.filter({ user_id: user.id }),
    ]);

    const counted = uniqueFlagKeys(flags);
    const ban = bans[0] || null;

    return Response.json({
      threshold: AUTO_SUSPEND_THRESHOLD,
      counted: counted.length,
      remaining: Math.max(0, AUTO_SUSPEND_THRESHOLD - counted.length),
      pending: flags.filter((f: any) => f.status === 'pending').length,
      upheld: flags.filter((f: any) => f.status === 'upheld').length,
      dismissed: flags.filter((f: any) => f.status === 'dismissed').length,
      ban: ban
        ? {
            status: ban.status || 'banned',
            reason: ban.reason || '',
            banned_date: ban.banned_date || null,
            source: ban.source || 'manual',
          }
        : null,
      flags: flags.map((f: any) => ({
        id: f.id,
        deck_id: f.deck_id,
        deck_title: f.deck_title || '',
        category: f.category,
        severity: f.severity || 'medium',
        reason: f.reason || '',
        status: f.status || 'pending',
        scanned_at: f.scanned_at || f.created_date,
      })),
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}