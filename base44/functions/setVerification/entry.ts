import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { buildChecklist } from '../../shared/schoolVerification.ts';

// Admin-only verification toggle. Re-reads the stored record immediately before
// writing and records who made the change and when. The checklist never blocks
// an admin: `dry_run` returns the failing items so the confirmation dialog can
// name them, and `override: true` writes through and records the override.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const me = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!me) return Response.json({ error: 'Sign in first.' }, { status: 401 });
    if (me.role !== 'admin') return Response.json({ error: 'Admins only.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const userId = (body?.user_id || '').toString();
    const next = body?.verified === true;
    if (!userId) return Response.json({ error: 'user_id is required' }, { status: 400 });

    // Nobody changes their own verification status, admins included.
    if (userId === me.id) {
      return Response.json(
        { error: "You can't change your own verification status." },
        { status: 403 }
      );
    }

    const svc = base44.asServiceRole;
    const target = await svc.entities.User.get(userId).catch(
      (e) => (e.status === 404 ? null : Promise.reject(e))
    );

    if (!target) return Response.json({ error: 'User not found' }, { status: 404 });
    if (target.role === 'admin') {
      return Response.json({ error: 'Admins are verified automatically.' }, { status: 400 });
    }

    // Re-read the stored record right before writing, so a stale page can never
    // flip the wrong state.
    const existing = await svc.entities.Verification.filter({ user_id: userId });
    const record = existing[0] || null;
    if ((record?.is_verified === true) === next) {
      return Response.json({ ok: true, is_verified: next, unchanged: true, record });
    }

    // Run the live checklist. It never blocks the write: a failing item is
    // reported back so the admin can confirm an explicit override.
    let failed: any[] = [];
    if (next) {
      const checks = await buildChecklist(base44, target, {});
      failed = (checks || []).filter((c) => c.state === 'fail');
      if (body?.dry_run === true) {
        return Response.json({ ok: true, dry_run: true, failing: failed, checks });
      }
      if (failed.length && body?.override !== true) {
        return Response.json(
          {
            error: 'This account has failing checklist items. Confirm the override to verify it anyway.',
            requires_override: true,
            failing: failed,
          },
          { status: 400 }
        );
      }
    }

    const now = new Date().toISOString();
    const actor = me.email || me.id;
    const isOverride = failed.length > 0;
    const patch = {
      is_verified: next,
      last_action_by: actor,
      last_action_at: now,
      ...(next ? { verified_by: actor, verified_at: now } : { verified_by: '', verified_at: '' }),
      override: isOverride,
      override_checks: failed.map((f) => f.label),
    };

    let saved;
    if (record) {
      saved = await svc.entities.Verification.update(record.id, patch);
    } else {
      saved = await svc.entities.Verification.create({
        user_id: userId,
        full_name: target.full_name || '',
        email: target.email || '',
        role: target.role || 'user',
        ...patch,
      });
    }

    // Mirror the state into the public badge.
    try {
      const badges = await svc.entities.CreatorBadge.filter({ user_id: userId });
      if (badges.length) await svc.entities.CreatorBadge.update(badges[0].id, { is_verified: next });
      else await svc.entities.CreatorBadge.create({ user_id: userId, is_verified: next, is_admin: false });
    } catch { /* badge mirroring is best effort */ }

    return Response.json({ ok: true, is_verified: next, override: isOverride, record: saved });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}