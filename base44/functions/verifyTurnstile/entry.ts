// Cloudflare Turnstile verification for the sign-in and sign-up forms.
// Deliberately unauthenticated: it runs before a session exists. It answers only
// "was this token solved for this action on one of our hostnames?", and never
// touches app data.
const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const ALLOWED_HOSTNAMES = [
  'flashflowstudy.com',
  'www.flashflowstudy.com',
  'flashflowstudy.base44.app',
];
const LOCAL_HOSTNAMES = ['localhost', '127.0.0.1'];

/** Lowercased hostname of an absolute URL, or "" when it isn't one. */
function hostnameOf(value) {
  try {
    return new URL(value).hostname.toLowerCase();
  } catch {
    return '';
  }
}

export default async function (req) {
  try {
    const payload = await req.json().catch(() => ({}));
    const token = typeof payload?.token === 'string' ? payload.token.trim() : '';
    const action = typeof payload?.action === 'string' ? payload.action.trim() : '';

    const secret = process.env.TURNSTILE_SECRET_KEY;
    if (!secret) {
      console.error('verifyTurnstile: TURNSTILE_SECRET_KEY is not configured');
      return Response.json(
        { error: 'The security check is not available right now.' },
        { status: 500 }
      );
    }

    if (!token || token.length > 2048) {
      return Response.json({ error: 'Please complete the security check.' }, { status: 400 });
    }

    let result = null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const body = new FormData();
      body.append('secret', secret);
      body.append('response', token);
      const res = await fetch(SITEVERIFY_URL, {
        method: 'POST',
        body,
        signal: controller.signal,
      });
      result = await res.json();
    } catch (error) {
      console.error('verifyTurnstile: siteverify request failed —', error?.message || error);
      result = null;
    } finally {
      clearTimeout(timer);
    }

    // localhost is only accepted when the call itself came from localhost, so
    // the editor preview keeps working without opening that door elsewhere.
    const originHost = hostnameOf(req.headers.get('origin') || req.headers.get('referer') || '');
    const fromLocalhost = LOCAL_HOSTNAMES.includes(originHost);
    const solvedHost = String(result?.hostname || '').toLowerCase();

    const solved = result?.success === true;
    const hostnameOk =
      ALLOWED_HOSTNAMES.includes(solvedHost) || (fromLocalhost && LOCAL_HOSTNAMES.includes(solvedHost));
    const actionOk = !!action && result?.action === action;

    if (!solved || !hostnameOk || !actionOk) {
      return Response.json(
        { error: 'Security check failed. Please try again.' },
        { status: 403 }
      );
    }

    return Response.json({ ok: true });
  } catch (error) {
    console.error('verifyTurnstile: unexpected error —', error?.message || error);
    return Response.json(
      { error: 'We could not check the security check. Please try again.' },
      { status: 500 }
    );
  }
}