// Duplicate-account guard.
//
// Base44 runs the Google flow outside the app, so an email that already has an
// email-and-password account can end up with a second account by signing in
// with Google. This reports whether the caller is one of several records for
// the same email, and whether it is the earliest one. It reveals nothing about
// the other records beyond their existence and the original's created date.
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const email = String(user.email || '').trim().toLowerCase();
    if (!email) {
      return Response.json({
        duplicate: false,
        is_original: false,
        original_created_date: null,
        account_count: 0,
      });
    }

    // User records are only listable with the service role; match on the
    // trimmed, lowercased email so casing never hides a duplicate.
    const users = await base44.asServiceRole.entities.User.list('-created_date', 2000);
    const matches = (Array.isArray(users) ? users : [])
      .filter((u) => String(u.email || '').trim().toLowerCase() === email)
      .sort((a, b) => new Date(a.created_date).getTime() - new Date(b.created_date).getTime());

    const original = matches[0] || null;

    return Response.json({
      duplicate: matches.length > 1,
      is_original: !!original && original.id === user.id,
      original_created_date: original?.created_date || null,
      account_count: matches.length,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}