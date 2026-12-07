import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import {
  isFreeMailDomain,
  isSupportedSchoolDomain,
  isValidDomain,
  normalizeDomain,
  normalizeEmail,
} from '../../shared/schoolVerification.ts';

// A user asks for their school's domain to be added to the allowlist. An admin
// reviews the request in app; approving it creates a SchoolDomain record, which
// makes the domain work for verification straight away.

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) {
      return Response.json({ error: 'Please sign in to request your school domain.' }, { status: 401 });
    }

    const payload = await req.json().catch(() => ({}));
    const schoolName = (payload?.school_name ?? '').toString().trim().slice(0, 120);
    const note = (payload?.note ?? '').toString().trim().slice(0, 500);
    const domain = normalizeDomain(payload?.domain);

    if (!schoolName) {
      return Response.json({ error: "Enter your school's name." }, { status: 400 });
    }
    if (!isValidDomain(domain)) {
      return Response.json(
        { error: "Enter your school's domain, such as yourschool.org." },
        { status: 400 }
      );
    }
    if (isFreeMailDomain(`mailbox@${domain}`)) {
      return Response.json(
        { error: "That is a personal email address. Use your school's own domain." },
        { status: 400 }
      );
    }
    if (await isSupportedSchoolDomain(base44, domain)) {
      return Response.json(
        { error: 'That domain is already supported, verify your school email instead.' },
        { status: 400 }
      );
    }

    // One open pending request per domain: hand back the existing one rather
    // than creating a duplicate.
    const pending = await base44.asServiceRole.entities.SchoolDomainRequest.filter({
      domain,
      status: 'pending',
    });
    if ((pending || []).length) {
      const mine = pending.find((r) => r.user_id === user.id || r.created_by_id === user.id);
      return Response.json(mine ? { request: mine, already_pending: true } : { already_pending: true });
    }

    // Created with the caller's own token so the record belongs to them.
    const record = await base44.entities.SchoolDomainRequest.create({
      school_name: schoolName,
      domain,
      requester_email: normalizeEmail(user.email),
      user_id: user.id,
      note,
      status: 'pending',
    });

    return Response.json({ request: record });
  } catch (error) {
    console.log('requestSchoolDomain failed —', error?.message || error);
    return Response.json(
      { error: 'Something went wrong sending your request. Please try again in a moment.' },
      { status: 500 }
    );
  }
}