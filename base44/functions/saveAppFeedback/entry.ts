// Saves a rating prompt answer. Everything is re-validated here: the client is
// never trusted for the rating range, the text lengths, or the one-record-per-
// user rule. The follow-up note is written onto the same record.
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const MAX_TESTIMONIAL = 500;
const MAX_IMPROVEMENT = 1000;

function clean(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const improvementNote = body.improvement_note === undefined ? null : clean(body.improvement_note);
    if (improvementNote !== null && improvementNote.length > MAX_IMPROVEMENT) {
      return Response.json({ error: `Keep that under ${MAX_IMPROVEMENT} characters.` }, { status: 400 });
    }

    const existing = await base44.asServiceRole.entities.AppFeedback.filter({ user_id: user.id });
    const current = existing[0] || null;

    // A follow-up note on an existing record: the only field ever changed.
    if (current) {
      if (improvementNote === null) {
        return Response.json({ error: 'Feedback already submitted', feedback: current }, { status: 409 });
      }
      const feedback = await base44.asServiceRole.entities.AppFeedback.update(current.id, {
        improvement_note: improvementNote,
      });
      return Response.json({ feedback });
    }

    if (improvementNote !== null) {
      return Response.json({ error: 'Send a rating first' }, { status: 400 });
    }

    const rating = Number(body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return Response.json({ error: 'Rating must be a whole number from 1 to 5' }, { status: 400 });
    }

    const testimonial = clean(body.testimonial);
    if (testimonial.length > MAX_TESTIMONIAL) {
      return Response.json({ error: `Keep that under ${MAX_TESTIMONIAL} characters.` }, { status: 400 });
    }

    // Created as the signed-in user, so the record stays readable by them.
    const feedback = await base44.entities.AppFeedback.create({
      user_id: user.id,
      user_email: String(user.email || '').trim().toLowerCase(),
      rating,
      testimonial,
      share_permission: body.share_permission === true,
      prompt_version: clean(body.prompt_version).slice(0, 20) || 'v1',
    });

    return Response.json({ feedback });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}