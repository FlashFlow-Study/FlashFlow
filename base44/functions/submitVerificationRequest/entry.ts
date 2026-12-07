import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { buildChecklist, checkDisplayName, normalizeEmail, SCHOOL_EMAIL_MAX_AGE_DAYS } from '../../shared/schoolVerification.ts';

// Creates a creator verification request. The checklist is recomputed here from
// live data so nothing the browser claims is trusted, and teacher requests must
// carry a freshly verified school email.

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) {
      return Response.json({ error: 'Please sign in to request verification.' }, { status: 401 });
    }

    const payload = await req.json().catch(() => ({}));
    const statement = (payload?.statement ?? '').toString().trim().slice(0, 500);
    const accepted = payload?.accepted === true;
    const deckIds = Array.isArray(payload?.deck_ids) ? payload.deck_ids.map((d) => String(d)).slice(0, 50) : [];
    const schoolEmail = normalizeEmail(payload?.school_email);
    const representsSchool = payload?.represents_school === true;
    const isTeacher = user.is_teacher === true;
    const needsSchoolEmail = isTeacher || representsSchool || !!schoolEmail;

    if (!accepted) {
      return Response.json(
        { error: 'Please confirm your decks are your own work, accurate and school appropriate.' },
        { status: 400 }
      );
    }
    if (!statement) {
      return Response.json({ error: 'Add a short statement about what you create before submitting.' }, { status: 400 });
    }
    // A real display name is required before a request can be sent.
    const nameCheck = checkDisplayName(user);
    if (!nameCheck.ok) {
      return Response.json(
        { error: `Update your display name on the Account page before requesting verification. ${nameCheck.detail}` },
        { status: 400 }
      );
    }

    const open = await base44.asServiceRole.entities.VerificationRequest.filter({
      user_id: user.id,
      status: 'pending',
    });
    if (open && open.length) {
      return Response.json(
        { error: 'You already have a request waiting for review. We will be in touch soon.' },
        { status: 409 }
      );
    }

    let schoolEmailVerifiedAt = null;
    if (needsSchoolEmail) {
      let verifiedAt = null;
      if (schoolEmail) {
        const records = await base44.asServiceRole.entities.SchoolEmailVerification.filter({
          user_id: user.id,
          school_email: schoolEmail,
        });
        const latest = (records || [])
          .filter((r) => r.verified_at)
          .sort((a, b) => new Date(b.verified_at).getTime() - new Date(a.verified_at).getTime())[0];
        if (latest) {
          const ageDays = (Date.now() - new Date(latest.verified_at).getTime()) / (24 * 60 * 60 * 1000);
          if (ageDays < SCHOOL_EMAIL_MAX_AGE_DAYS) verifiedAt = latest.verified_at;
        }
      }
      if (!verifiedAt) {
        return Response.json(
          { error: 'Verify your school email before requesting teacher verification.' },
          { status: 403 }
        );
      }
      schoolEmailVerifiedAt = verifiedAt;
    }

    const checks = await buildChecklist(base44, user, {
      includeSchoolEmail: needsSchoolEmail,
      schoolEmail,
      schoolEmailVerifiedAt,
    });

    const created = await base44.entities.VerificationRequest.create({
      user_id: user.id,
      full_name: user.display_name || user.full_name || '',
      email: user.email || '',
      statement,
      deck_ids: deckIds,
      checklist_snapshot: {
        checks,
        self_certified: accepted,
        checked_at: new Date().toISOString(),
      },
      accepted,
      school_email: needsSchoolEmail ? schoolEmail : '',
      school_email_verified: !!schoolEmailVerifiedAt,
      status: 'pending',
    });

    return Response.json({ ok: true, request: created });
  } catch (error) {
    return Response.json(
      { error: 'We could not submit your request just now. Please try again in a moment.' },
      { status: 500 }
    );
  }
}