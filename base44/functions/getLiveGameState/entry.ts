import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { buildChoiceOptions, roundTimeLimit } from '../../shared/liveGame.ts';

// Cards rarely change mid-game, so cache them briefly per deck to avoid
// re-reading the whole deck on every poll from every player.
const cardCache = new Map<string, { at: number; cards: any[] }>();
const CARD_TTL_MS = 60000;

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json();
    const game_id = (body?.game_id || '').toString();
    const player_id = (body?.player_id || '').toString();
    if (!game_id) return Response.json({ error: 'game_id required' }, { status: 400 });

    const game = await base44.asServiceRole.entities.LiveGame.get(game_id).catch(() => null);
    if (!game) return Response.json({ error: 'Game not found' }, { status: 404 });

    const players = await base44.asServiceRole.entities.LivePlayer.filter({ game_id }, 'joined_at', 250);

    // Authorization: a joined player proves identity with the player_token issued
    // at join time. The authenticated game host may fetch full state without a
    // token (projector view). Anything else is rejected, so a guessed
    // game_id/player_id can't read cards or tamper with scores.
    const player_token = (body?.player_token || '').toString();
    if (player_id) {
      const playerRec = players.find(p => p.id === player_id);
      if (!playerRec || !player_token || player_token !== playerRec.join_token) {
        let authedUser = null;
        try { authedUser = await base44.auth.me(); } catch { authedUser = null; }
        if (!authedUser || authedUser.id !== game.host_user_id) {
          return Response.json({ error: 'Invalid player token' }, { status: 403 });
        }
      }
    } else {
      let authedUser = null;
      try { authedUser = await base44.auth.me(); } catch { authedUser = null; }
      if (!authedUser || authedUser.id !== game.host_user_id) {
        return Response.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    let cards: any[] = [];
    if (game.card_order.length) {
      const hit = cardCache.get(game.deck_id);
      if (hit && Date.now() - hit.at < CARD_TTL_MS) {
        cards = hit.cards;
      } else {
        cards = await base44.asServiceRole.entities.Card.filter({ deck_id: game.deck_id }, 'order', 200);
        cardCache.set(game.deck_id, { at: Date.now(), cards });
      }
    }
    const cardMap = {};
    cards.forEach(c => { cardMap[c.id] = c; });
    const totalRounds = game.card_order.length;

    // The requesting player's current card (and whether they already answered it).
    let myCard = null;
    let alreadyAnswered = false;
    if (game.status === 'in_progress' && player_id) {
      const me = players.find(p => p.id === player_id);
      if (me) {
        const myCardId = game.mode === 'race' ? game.current_card_id : (game.card_order[me.current_index] || '');
        if (myCardId) {
          myCard = cardMap[myCardId] || null;
          const ans = await base44.asServiceRole.entities.LiveAnswer.filter({ game_id, player_id, card_id: myCardId }, undefined, 5);
          alreadyAnswered = ans.length > 0;
        }
      }
    }

    // Host projector current card (race mode).
    let hostCard = null;
    if (game.status === 'in_progress' && game.mode === 'race' && game.current_card_id) {
      hostCard = cardMap[game.current_card_id] || null;
    }

    // Race rounds run on a clock: how long this card gets, and how much is left.
    const raceCard = game.mode === 'race' ? (cardMap[game.current_card_id] || null) : null;
    const timeLimit = raceCard ? roundTimeLimit(raceCard) : 0;
    const elapsedSecs = game.card_started_at ? (Date.now() - new Date(game.card_started_at).getTime()) / 1000 : 0;
    const secondsLeft = timeLimit ? Math.max(0, Math.ceil(timeLimit - elapsedSecs)) : 0;

    // Team aggregation (team mode).
    const teams = {};
    players.forEach(p => {
      const t = p.team_number || 0;
      if (!teams[t]) teams[t] = { team_number: t, score: 0, correct: 0, answered: 0, members: 0 };
      teams[t].score += p.score || 0;
      teams[t].correct += p.cards_correct || 0;
      teams[t].answered += p.cards_answered || 0;
      teams[t].members += 1;
    });
    const teamList = Object.values(teams).map(t => ({
      team_number: t.team_number,
      score: t.score,
      correct: t.correct,
      answered: t.answered,
      members: t.members,
      progress: totalRounds ? Math.min(1, t.correct / totalRounds) : 0
    })).sort((a, b) => b.correct - a.correct || b.score - a.score);

    const playersOut = players.map(p => ({
      id: p.id,
      display_name: p.display_name,
      team_number: p.team_number || 0,
      score: p.score || 0,
      cards_answered: p.cards_answered || 0,
      cards_correct: p.cards_correct || 0,
      current_index: p.current_index || 0,
      progress: game.mode === 'race'
        ? (totalRounds ? Math.min(1, (p.cards_correct || 0) / totalRounds) : 0)
        : (totalRounds ? Math.min(1, (p.current_index || 0) / totalRounds) : 0)
    })).sort((a, b) => b.score - a.score);

    // Cards go out without their answer: the right one only ever travels inside
    // the multiple-choice options. Options are built from the deck's own answers
    // and come out in the same order on every poll.
    const answerMode = game.answer_mode === 'choice' ? 'choice' : 'typed';
    const deckAnswers = cards.map(c => c.back);
    const cardOut = (card) => {
      if (!card) return null;
      const out: any = { id: card.id, front: card.front };
      if (answerMode === 'choice') {
        out.options = buildChoiceOptions(card.back, deckAnswers, `${game.id}:${card.id}`);
      }
      return out;
    };

    return Response.json({
      game: {
        id: game.id,
        deck_id: game.deck_id,
        deck_title: game.deck_title,
        join_code: game.join_code,
        mode: game.mode,
        answer_mode: answerMode,
        status: game.status,
        host_user_id: game.host_user_id,
        current_card_id: game.current_card_id,
        current_round: game.current_round || 0,
        card_started_at: game.card_started_at,
        time_limit: timeLimit,
        seconds_left: secondsLeft,
        total_rounds: totalRounds,
        race_progress: game.mode === 'race' && totalRounds ? Math.min(1, (game.current_round || 0) / totalRounds) : 0,
        winning_team: game.winning_team || 0
      },
      players: playersOut,
      teams: teamList,
      my_card: cardOut(myCard),
      already_answered: alreadyAnswered,
      host_card: cardOut(hostCard)
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}