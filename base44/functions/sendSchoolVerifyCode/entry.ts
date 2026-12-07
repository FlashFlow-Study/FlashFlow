import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { withEmailFooter } from '../../shared/emailFooter.ts';
import {
  isFreeMailDomain,
  isSupportedSchoolDomain,
  isValidEmail,
  normalizeDomain,
  normalizeEmail,
  sha256Hex,
} from '../../shared/schoolVerification.ts';

// Sends a 6 digit code to a school email address so a teacher can prove they
// can receive mail there. The code itself is only ever stored as a hash.

const MAX_CODES_PER_HOUR = 3;
const COOLDOWN_SECONDS = 60;
const CODE_TTL_MINUTES = 15;

function sixDigitCode() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(buf[0] % 1000000).padStart(6, '0');
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) {
      return Response.json({ error: 'Please sign in to verify a school email address.' }, { status: 401 });
    }

    const payload = await req.json().catch(() => ({}));
    const schoolEmail = normalizeEmail(payload?.school_email);

    if (!schoolEmail) {
      return Response.json({ error: 'Enter the school email address you want to verify.' }, { status: 400 });
    }
    if (!isValidEmail(schoolEmail)) {
      return Response.json({ error: 'That email address does not look right. Check it and try again.' }, { status: 400 });
    }
    if (isFreeMailDomain(schoolEmail)) {
      return Response.json(
        { error: 'That is a personal email address. Use the school address you want verified.' },
        { status: 400 }
      );
    }

    // Only a domain on the built-in allowlist or approved by an admin may receive
    // a code. Anything else is refused, and the user is pointed at the school
    // domain request flow.
    const domain = normalizeDomain(schoolEmail.split('@')[1] || '');
    if (!(await isSupportedSchoolDomain(base44, domain))) {
      return Response.json(
        {
          error: "Your school's domain is not on our list yet.",
          code: 'domain_not_listed',
          domain,
        },
        { status: 403 }
      );
    }

    const now = Date.now();
    const existing = await base44.asServiceRole.entities.SchoolEmailVerification.filter({ user_id: user.id });
    const sends = (existing || [])
      .filter((r) => r.sent_at)
      .sort((a, b) => new Date(b.sent_at).getTime() - new Date(a.sent_at).getTime());

    const lastHour = sends.filter((r) => new Date(r.sent_at).getTime() >= now - 60 * 60 * 1000);
    if (lastHour.length >= MAX_CODES_PER_HOUR) {
      return Response.json(
        { error: 'You have asked for 3 codes in the last hour. Please wait a little before trying again.' },
        { status: 429 }
      );
    }

    const newest = sends[0];
    if (newest) {
      const elapsedSeconds = (now - new Date(newest.sent_at).getTime()) / 1000;
      if (elapsedSeconds < COOLDOWN_SECONDS) {
        const wait = Math.max(1, Math.ceil(COOLDOWN_SECONDS - elapsedSeconds));
        return Response.json(
          { error: `Please wait ${wait} second${wait === 1 ? '' : 's'} before asking for another code.`, retryAfter: wait },
          { status: 429 }
        );
      }
    }

    const code = sixDigitCode();
    const record = await base44.asServiceRole.entities.SchoolEmailVerification.create({
      user_id: user.id,
      school_email: schoolEmail,
      code_hash: await sha256Hex(code + user.id),
      expires_at: new Date(now + CODE_TTL_MINUTES * 60 * 1000).toISOString(),
      attempts: 0,
      sent_at: new Date(now).toISOString(),
    });

    const text = withEmailFooter(`Hi,

Someone asked to verify this email address as a school address for a FlashFlow account.

Your verification code is: ${code}

Enter this code on the FlashFlow verification page within 15 minutes. After that the code expires and you will need to ask for a new one.

This code was requested from a FlashFlow account. If it was not you, you can safely ignore this email — nothing will be verified.`);

    try {
      await base44.asServiceRole.integrations.Core.SendEmail({
        to: schoolEmail,
        subject: 'Your FlashFlow school verification code',
        text,
        from_name: 'FlashFlow Mailbot',
      });
    } catch (sendError) {
      console.log('sendSchoolVerifyCode: SendEmail failed —', sendError?.message || sendError);
      await base44.asServiceRole.entities.SchoolEmailVerification.delete(record.id).catch(() => {});
      return Response.json(
        { error: 'We could not send the email just now. Check the address and try again in a minute.' },
        { status: 502 }
      );
    }

    return Response.json({ ok: true, retryAfter: COOLDOWN_SECONDS });
  } catch (error) {
    return Response.json(
      { error: 'Something went wrong sending your code. Please try again in a moment.' },
      { status: 500 }
    );
  }
}