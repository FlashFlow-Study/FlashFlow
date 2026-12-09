// Duplicate-account guard.
//
// Base44 runs the Google flow outside the app, so an email that already has an
// email-and-password account can end up with a second account by signing in
// with Google. This reports whether the caller is one of several records for
// the same email, and whether it is the earliest one. It reveals nothing about
// the other records beyond their existence and the original's created date.
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { findDuplicateMatches } from '../../shared/duplicateAccount.ts';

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
    // trimmed, lowercased email so casing never hides a duplicate. Walk every
    // cursor page instead of the newest 2,000 records: a matching account
    // older than that page must not be missed (issue #40).
    const users: any[] = [];
    let cursor: string | null = null;
    for (;;) {
      const page: any = await base44.asServiceRole.entities.User.filter(
        {},
        { sort: '-created_date', limit: 5000, cursor }
      );
      if (!page || !Array.isArray(page.items) || !page.items.length) break;
      users.push(...page.items);
      if (!page.has_more || !page.next_cursor) break;
      cursor = page.next_cursor;
    }

    return Response.json(findDuplicateMatches(users, email, user.id));
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}