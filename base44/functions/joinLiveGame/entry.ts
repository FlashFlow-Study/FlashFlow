import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { sha256Hex } from '../../shared/schoolVerification.ts';

// Join limits, per caller IP. A school shares one public IP, so the attempt
// ceiling is sized for a whole class joining the same game at once.
const MINUTE_LIMIT = 120;
const HOUR_LIMIT = 600;
const WRONG_LIMIT = 20;
const WRONG_WINDOW_MS = 10 * 60 * 1000; // wrong codes are counted over 10 minutes
const LOCKOUT_MS = 5 * 60 * 1000; // then that code is blocked for 5 minutes
const MAX_GAME_AGE_MS = 12 * 60 * 60 * 1000; // codes older than 12 hours stop resolving
const STALE_MS = 24 * 60 * 60 * 1000; // counter rows older than this are cleared
const ROW_LIMIT = 50;

const INVALID_CODE = { error: "That code isn't valid." };
const TOO_MANY_ATTEMPTS = { error: 'Too many join attempts. Wait a minute and try again.' };
const TOO_MANY_WRONG = { error: 'Too many wrong codes. Try again later.' };

const time = (value) => (value ? new Date(value).getTime() : NaN);

// Every row stored for a key, newest window first. Counting always reads all of
// them: parallel attempts can leave more than one row for a key, so one row is
// never the whole story. One read serves every key the request needs.
async function rowsFor(limits, keys, limit = ROW_LIMIT) {
  const found = await limits.filter({ key: { $in: keys } }, '-window_start', limit);
  const rows = Array.isArray(found) ? found : (found?.items || []);
  const grouped = {};
  keys.forEach((key) => { grouped[key] = []; });
  rows.forEach((row) => {
    const bucket = grouped[row.key];
    if (bucket && bucket.length < limit) bucket.push(row);
  });
  return grouped;
}

function activeRows(rows, fromMs) {
  return (rows || [])
    .filter((row) => time(row.window_start) >= fromMs)
    .sort((a, b) => time(b.window_start) - time(a.window_start));
}

function activeSum(rows, fromMs) {
  return activeRows(rows, fromMs).reduce((total, row) => total + (Number(row.count) || 0), 0);
}

// Count one attempt against a window: add to the newest live row, or open the
// window's first row when none is live. Never leaves a second live row behind.
async function addOne(limits, key, rows, fromMs, newWindowStart) {
  const newest = activeRows(rows, fromMs)[0];
  if (!newest) {
    await limits.create({ key, count: 1, window_start: newWindowStart });
    return;
  }
  const res = await limits.updateMany({ id: newest.id }, { $inc: { count: 1 } });
  if (res && res.updated === 0) {
    // The row vanished between read and write: count against what is there now
    // rather than adding a duplicate.
    const again = activeRows((await rowsFor(limits, [key]))[key], fromMs)[0];
    if (again) await limits.updateMany({ id: again.id }, { $inc: { count: 1 } });
    else await limits.create({ key, count: 1, window_start: newWindowStart });
  }
}

// Drop this caller's day-old rows. Wrong-code rows are kept per join code, so
// they are matched by prefix rather than by exact key.
async function pruneStale(limits, keys, ipKey, now) {
  const cutoff = new Date(now - STALE_MS).toISOString();
  const filters = [
    { key: keys.min, window_start: { $lt: cutoff } },
    { key: { $regex: `^(wrong|lock):${ipKey}` }, window_start: { $lt: cutoff } }
  ];
  for (const filter of filters) {
    const old = await limits.filter(filter, undefined, ROW_LIMIT);
    const rows = Array.isArray(old) ? old : (old?.items || []);
    if (rows.length) await limits.deleteMany({ id: { $in: rows.map((row) => row.id) } });
  }
}

async function lockOut(limits, lockKey, lockRows, now) {
  const expiry = new Date(now + LOCKOUT_MS).toISOString();
  const existing = (lockRows || [])[0];
  if (existing) await limits.update(existing.id, { count: 1, window_start: expiry });
  else await limits.create({ key: lockKey, count: 1, window_start: expiry });
}

// Rate limit + lockout gate. One read and one write: the attempt buckets carry
// both the per-minute and per-hour totals, and the wrong-code rows travel with
// the lock row. Returns the verdict plus the rows the wrong-code path reuses.
async function gate(limits, keys, ipKey, now) {
  const minuteStart = Math.floor(now / 60000) * 60000;
  const hourStart = Math.floor(now / 3600000) * 3600000;

  // Rows are one per active minute, so the hour total is the last hour's buckets.
  // Read apart from the wrong-code rows: those are per join code, and a caller
  // probing many codes must not crowd the attempt buckets out of the read.
  const attemptRows = (await rowsFor(limits, [keys.min], 60))[keys.min];
  const counter = await rowsFor(limits, [keys.lock, keys.wrong], 100);
  const lockRows = counter[keys.lock];
  const wrongRows = counter[keys.wrong];

  const state = { attemptRows, lockRows, wrongRows, verdict: null };
  if (activeRows(lockRows, now).length) return { ...state, verdict: 'lock' };
  if (activeSum(attemptRows, minuteStart) >= MINUTE_LIMIT) return { ...state, verdict: 'attempts' };
  if (activeSum(attemptRows, hourStart) >= HOUR_LIMIT) return { ...state, verdict: 'attempts' };

  await addOne(limits, keys.min, attemptRows, minuteStart, new Date(minuteStart).toISOString());

  // A fresh minute is the moment to clear this caller's day-old rows.
  if (!activeRows(attemptRows, minuteStart).length) {
    await pruneStale(limits, keys, ipKey, now);
  }
  return state;
}

// Count a wrong code and block that code for this caller once the 10-minute
// total reaches 20. Returns true when the code is now blocked.
async function registerWrong(limits, keys, wrongRows, now) {
  const fromMs = now - WRONG_WINDOW_MS;
  if (activeSum(wrongRows, fromMs) >= WRONG_LIMIT) {
    await lockOut(limits, keys.lock, (await rowsFor(limits, [keys.lock]))[keys.lock], now);
    return true;
  }
  await addOne(limits, keys.wrong, wrongRows, fromMs, new Date(now).toISOString());
  // Count first, then re-read: parallel attempts then add up, so the last one in
  // a burst sees the full total and is the one that locks the caller out.
  const after = await rowsFor(limits, [keys.wrong, keys.lock], 100);
  if (activeSum(after[keys.wrong], fromMs) < WRONG_LIMIT) return false;
  await lockOut(limits, keys.lock, after[keys.lock], now);
  return true;
}

// Public join endpoint (no user auth): a 5-character code is the only barrier,
// so attempts are rate limited and wrong codes are locked out per IP before any
// code is looked up. Success behaviour is unchanged.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json();
    const join_code = (body?.join_code || '').toString().trim().toUpperCase();
    const display_name = (body?.display_name || '').toString().trim();
    if (!join_code) return Response.json({ error: 'Enter a join code' }, { status: 400 });
    if (!display_name) return Response.json({ error: 'Enter a display name' }, { status: 400 });
    if (display_name.length > 30) return Response.json({ error: 'Display name must be 30 characters or fewer' }, { status: 400 });

    // --- Per-caller limits (keyed on a hash of the IP; the raw address is never stored) ---
    // A broken counter must never break a legitimate join: if it can't be read or
    // written, the request falls through to normal validation.
    const now = Date.now();
    const limits = base44.asServiceRole.entities.LiveJoinRateLimit;
    const forwardedIp = (req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || '')
      .split(',')[0]
      .trim();
    let ipKey = null;
    try {
      ipKey = await sha256Hex(forwardedIp || 'unknown');
    } catch {
      ipKey = null;
    }
    // Wrong codes are counted per caller and per join code: repeated guessing at
    // one code blocks that code for that IP, while anyone typing a different
    // code for their own game is unaffected.
    const keys = { min: `min:${ipKey}`, wrong: `wrong:${ipKey}:${join_code}`, lock: `lock:${ipKey}:${join_code}` };

    let state = { verdict: null, wrongRows: [], lockRows: [] };
    if (ipKey) {
      try {
        state = await gate(limits, keys, ipKey, now);
      } catch (error) {
        console.error('join rate limit unavailable:', error?.message);
        state = { verdict: null, wrongRows: [], lockRows: [] };
      }
    }
    if (state.verdict === 'lock') return Response.json(TOO_MANY_WRONG, { status: 429 });
    if (state.verdict === 'attempts') return Response.json(TOO_MANY_ATTEMPTS, { status: 429 });

    // --- Resolve the code against joinable games only ---
    // Wrong, ended and expired codes all answer identically, so a code can't be
    // probed for existence.
    const games = await base44.asServiceRole.entities.LiveGame.filter({ join_code }, undefined, 10);
    const game = games.find(g =>
      (g.status === 'lobby' || g.status === 'in_progress') &&
      !!g.created_date &&
      now - new Date(g.created_date).getTime() < MAX_GAME_AGE_MS
    );
    if (!game) {
      let lockedOut = false;
      if (ipKey) {
        try {
          lockedOut = await registerWrong(limits, keys, state.wrongRows, now);
        } catch (error) {
          console.error('wrong-code counter unavailable:', error?.message);
          lockedOut = false;
        }
      }
      if (lockedOut) return Response.json(TOO_MANY_WRONG, { status: 429 });
      return Response.json(INVALID_CODE, { status: 404 });
    }
    // A correct code clears the wrong-code rows for this caller and code.
    if (ipKey) {
      try {
        await limits.deleteMany({ key: keys.wrong });
      } catch { /* ignore */ }
    }
    if (game.status !== 'lobby') return Response.json({ error: 'That game has already started' }, { status: 400 });

    const players = await base44.asServiceRole.entities.LivePlayer.filter({ game_id: game.id }, undefined, 250);
    // The cap is set when the game is created: 100, or 200 for a verified host.
    const cap = Number(game.max_players) > 0 ? Number(game.max_players) : 100;
    if (players.length >= cap) {
      return Response.json({ error: `This game is full (${cap} players).` }, { status: 409 });
    }
    if (players.some(p => p.display_name.toLowerCase() === display_name.toLowerCase())) {
      return Response.json({ error: 'That name is taken in this game — pick another' }, { status: 409 });
    }

    const joinedAt = new Date().toISOString();
    // Per-player secret so a guessed game_id/player_id can't impersonate a
    // player or tamper with their score. Returned once at join time.
    const join_token = crypto.randomUUID();
    const player = await base44.asServiceRole.entities.LivePlayer.create({
      game_id: game.id,
      display_name,
      team_number: 0,
      score: 0,
      cards_answered: 0,
      cards_correct: 0,
      joined_at: joinedAt,
      last_seen: joinedAt,
      current_index: 0,
      current_card_started_at: '',
      join_token
    });

    return Response.json({ game_id: game.id, player_id: player.id, player_token: join_token, join_code, mode: game.mode });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}