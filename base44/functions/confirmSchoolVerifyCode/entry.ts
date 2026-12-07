import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { normalizeEmail, sha256Hex } from '../../shared/schoolVerification.ts';

// Confirms a school email code. Called with no code it reports the caller's
// latest verified school address instead (read-only), so the page can show the
// verified state after a reload — the table itself is admin-only.

const MAX_ATTEMPTS = 5;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) {
      return Response.json({ error: 'Please sign in to confirm your school email address.' }, { status: 401 });
    }

    const payload = await req.json().catch(() => ({}));
    const schoolEmail = normalizeEmail(payload?.school_email);
    const code = (payload?.code ?? '').toString().replace(/\D/g, '');

    // Status lookup only — never changes anything.
    if (!code) {
      const records = await base44.asServiceRole.entities.SchoolEmailVerification.filter({ user_id: user.id });
      const verified = (records || [])
        .filter((r) => r.verified_at && (!schoolEmail || r.school_email === schoolEmail))
        .sort((a, b) => new Date(b.verified_at).getTime() - new Date(a.verified_at).getTime());
      const latest = verified[0];
      if (!latest) return Response.json({ verified: false });
      return Response.json({
        verified: true,
        school_email: latest.school_email,
        verified_at: latest.verified_at,
      });
    }

    if (!schoolEmail) {
      return Response.json({ error: 'Enter the school email address you used.' }, { status: 400 });
    }
    if (code.length !== 6) {
      return Response.json({ error: 'Enter the 6 digit code from the email.' }, { status: 400 });
    }

    const records = await base44.asServiceRole.entities.SchoolEmailVerification.filter({
      user_id: user.id,
      school_email: schoolEmail,
    });
    const open = (records || [])
      .filter((r) => !r.verified_at)
      .sort((a, b) => new Date(b.created_date).getTime() - new Date(a.created_date).getTime())[0];

    if (!open) {
      return Response.json({ error: 'No code is waiting for that address. Send a new code first.' }, { status: 400 });
    }

    const attempts = open.attempts || 0;
    if (attempts >= MAX_ATTEMPTS) {
      return Response.json(
        { error: 'Too many attempts for that code. Send a new code and try again.' },
        { status: 429 }
      );
    }

    if (!open.expires_at || new Date(open.expires_at).getTime() < Date.now()) {
      return Response.json({ error: 'That code has expired. Send a new code and try again.' }, { status: 400 });
    }

    const matches = (await sha256Hex(code + user.id)) === open.code_hash;
    if (!matches) {
      const nextAttempts = attempts + 1;
      await base44.asServiceRole.entities.SchoolEmailVerification.update(open.id, { attempts: nextAttempts });
      return Response.json(
        {
          error: 'That code is not right. Check the email and try again.',
          attemptsLeft: Math.max(0, MAX_ATTEMPTS - nextAttempts),
        },
        { status: 400 }
      );
    }

    const verifiedAt = new Date().toISOString();
    await base44.asServiceRole.entities.SchoolEmailVerification.update(open.id, { verified_at: verifiedAt });
    return Response.json({ ok: true, verified: true, school_email: schoolEmail, verified_at: verifiedAt });
  } catch (error) {
    return Response.json(
      { error: 'Something went wrong checking your code. Please try again in a moment.' },
      { status: 500 }
    );
  }
}