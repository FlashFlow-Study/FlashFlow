import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Study groups build on the Classroom entity (type: "group"). Every action is
// gated by group membership and runs through the service role so that member
// lists, posts, sessions and leaderboard rows can be read without opening those
// entities up to the client. Nothing here ever returns an email address.

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MODES = ["flashcards", "quiz", "type", "test", "grid", "speaking", "smart"];

function randomCode() {
  let out = "";
  for (let i = 0; i < 6; i += 1) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

function nameFor(userRecord, profile) {
  return (
    String(userRecord?.full_name || "").trim() ||
    String(profile?.display_name || "").trim() ||
    "Member"
  );
}

function isGroupRecord(record) {
  return (record?.type || "class") === "group";
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

    const svc = base44.asServiceRole;
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || "").trim();

    const loadGroup = async (groupId: any) => {
      if (!groupId) return null;
      const record = await svc.entities.Classroom.get(String(groupId)).catch((e: any) =>
        e.status === 404 ? null : Promise.reject(e)
      );
      return record && isGroupRecord(record) ? record : null;
    };

    const requireMember = async (groupId: any) => {
      const group = await loadGroup(groupId);
      if (!group) {
        return { response: Response.json({ error: "Group not found." }, { status: 404 }) };
      }
      const members = Array.isArray(group.member_user_ids) ? group.member_user_ids : [];
      if (!members.includes(user.id)) {
        return { response: Response.json({ error: "You are not a member of this group." }, { status: 403 }) };
      }
      return { group };
    };

    const isBanned = async () => {
      const bans = await svc.entities.Ban.filter({ user_id: user.id });
      return Array.isArray(bans) && bans.length > 0;
    };

    const displayName = async () => {
      const profiles = await svc.entities.Profile.filter({ user_id: user.id }).catch(() => []);
      return nameFor(user, profiles[0]);
    };

    const namesFor = async (ids: string[]) => {
      const [users, profiles] = await Promise.all([
        svc.entities.User.filter({ id: { $in: ids } }).catch(() => []),
        svc.entities.Profile.filter({ user_id: { $in: ids } }).catch(() => []),
      ]);
      const userMap = new Map((users || []).map((u: any) => [u.id, u]));
      const profileMap = new Map((profiles || []).map((p: any) => [p.user_id, p]));
      const names = new Map<string, string>();
      ids.forEach((id) => names.set(id, nameFor(userMap.get(id), profileMap.get(id))));
      return names;
    };

    const decksInGroup = async (groupId: string) => {
      const decks = await svc.entities.Deck.filter({ classroom_id: groupId }, "-created_date", 200);
      return Array.isArray(decks) ? decks : [];
    };

    const syncDeckCards = async (deck: any, memberIds: string[]) => {
      const cards = await svc.entities.Card.filter({ deck_id: deck.id }, undefined, 1000);
      const list = Array.isArray(cards) ? cards : [];
      if (!list.length) return;
      await svc.entities.Card.bulkUpdate(
        list.map((c: any) => ({
          id: c.id,
          deck_classroom_members: memberIds,
          // A group set is never link-accessible: clamp, don't mirror.
          deck_is_public: deck?.classroom_id ? false : !!deck.is_public,
        }))
      );
    };

    const isOwnerOrAdmin = (deck: any) => {
      const owner = deck?.owner_user_id || deck?.created_by_id;
      return owner === user.id || user.role === "admin";
    };

    // ---------------------------------------------------------------- list
    if (action === "list") {
      const groups = await svc.entities.Classroom.filter(
        { type: "group", member_user_ids: user.id },
        "-created_date",
        100
      );
      const ids = (groups || []).map((g: any) => g.id);
      if (!ids.length) return Response.json({ groups: [] });

      const [decks, sessions] = await Promise.all([
        svc.entities.Deck.filter({ classroom_id: { $in: ids } }, undefined, 500).catch(() => []),
        svc.entities.GroupSession.filter({ classroom_id: { $in: ids } }, "starts_at", 500).catch(() => []),
      ]);

      const deckCounts = new Map<string, number>();
      (decks || []).forEach((d: any) => {
        deckCounts.set(d.classroom_id, (deckCounts.get(d.classroom_id) || 0) + 1);
      });

      const now = Date.now();
      const nextSession = new Map<string, any>();
      (sessions || []).forEach((s: any) => {
        const at = new Date(s.starts_at).getTime();
        if (!at || at < now) return;
        const current = nextSession.get(s.classroom_id);
        if (!current || new Date(s.starts_at).getTime() < new Date(current.starts_at).getTime()) {
          nextSession.set(s.classroom_id, s);
        }
      });

      return Response.json({
        groups: (groups || []).map((g: any) => {
          const session = nextSession.get(g.id);
          return {
            id: g.id,
            name: g.name || "Study group",
            subject: g.subject || "",
            description: g.description || "",
            member_count: (g.member_user_ids || []).length,
            deck_count: deckCounts.get(g.id) || 0,
            is_creator: g.created_by_id === user.id,
            next_session: session
              ? {
                  deck_id: session.deck_id,
                  deck_title: session.deck_title || "",
                  mode: session.mode || "flashcards",
                  starts_at: session.starts_at,
                }
              : null,
          };
        }),
      });
    }

    // -------------------------------------------------------------- create
    if (action === "create") {
      const name = String(body?.name || "").trim().slice(0, 80);
      if (!name) return Response.json({ error: "Give your group a name." }, { status: 400 });
      if (await isBanned()) {
        return Response.json({ error: "Your account can't create a group." }, { status: 403 });
      }

      let code = "";
      for (let i = 0; i < 8; i += 1) {
        const candidate = randomCode();
        const clash = await svc.entities.Classroom.filter({ join_code: candidate }, undefined, 1);
        if (!clash.length) {
          code = candidate;
          break;
        }
      }
      if (!code) return Response.json({ error: "Couldn't create a join code. Try again." }, { status: 500 });

      const ownerName = await displayName();

      // Created with the caller's own client so created_by_id is the creator.
      const group = await base44.entities.Classroom.create({
        name,
        description: String(body?.description || "").trim().slice(0, 300),
        subject: String(body?.subject || "").trim().slice(0, 60),
        join_code: code,
        type: "group",
        owner_name: ownerName,
        member_user_ids: [user.id],
      });

      await base44.entities.ClassroomMembership.create({
        classroom_id: group.id,
        classroom_name: group.name,
        student_email: user.email,
        user_id: user.id,
        status: "joined",
      });

      return Response.json({ group });
    }

    // ---------------------------------------------------------------- join
    if (action === "join") {
      const code = String(body?.code || "").trim().toUpperCase();
      if (!code) return Response.json({ error: "Enter a join code." }, { status: 400 });

      const found = await svc.entities.Classroom.filter({ join_code: code }, undefined, 5);
      const group = (found || []).find((g: any) => isGroupRecord(g));
      // Not a group code — the caller falls back to joining a class.
      if (!group) return Response.json({ not_group: true });

      if (await isBanned()) {
        return Response.json({ error: "Your account can't join a group." }, { status: 403 });
      }

      const members = Array.isArray(group.member_user_ids) ? group.member_user_ids : [];
      if (members.includes(user.id)) {
        return Response.json({ group, already_joined: true });
      }

      const memberIds = [...members, user.id];
      const updated = await svc.entities.Classroom.update(group.id, { member_user_ids: memberIds });

      const existing = await svc.entities.ClassroomMembership.filter({
        classroom_id: group.id,
        student_email: user.email,
      });
      if (existing.length) {
        if (existing[0].status !== "joined" || existing[0].user_id !== user.id) {
          await svc.entities.ClassroomMembership.update(existing[0].id, {
            user_id: user.id,
            status: "joined",
          });
        }
      } else {
        await svc.entities.ClassroomMembership.create({
          classroom_id: group.id,
          classroom_name: group.name,
          student_email: user.email,
          user_id: user.id,
          status: "joined",
        });
      }

      const decks = await decksInGroup(group.id);
      if (decks.length) {
        await svc.entities.Deck.bulkUpdate(
          decks.map((d: any) => ({
            id: d.id,
            classroom_members: Array.from(new Set([...(d.classroom_members || []), user.id])),
          }))
        );
        for (const deck of decks) {
          const nextMembers = Array.from(new Set([...(deck.classroom_members || []), user.id]));
          await syncDeckCards(deck, nextMembers);
        }
      }

      return Response.json({ group: updated || group, already_joined: false });
    }

    // --------------------------------------------------------------- leave
    if (action === "leave") {
      const gate = await requireMember(body?.groupId);
      if (gate.response) return gate.response;
      const group = gate.group;

      if (group.created_by_id === user.id) {
        return Response.json(
          { error: "You created this group. Delete it instead of leaving." },
          { status: 400 }
        );
      }

      const memberIds = (group.member_user_ids || []).filter((id: string) => id !== user.id);
      await svc.entities.Classroom.update(group.id, { member_user_ids: memberIds });

      const mine = await svc.entities.ClassroomMembership.filter({
        classroom_id: group.id,
        student_email: user.email,
      });
      if (mine.length) {
        await svc.entities.ClassroomMembership.deleteMany({
          classroom_id: group.id,
          student_email: user.email,
        });
      }

      const decks = await decksInGroup(group.id);
      if (decks.length) {
        await svc.entities.Deck.bulkUpdate(
          decks.map((d: any) => ({
            id: d.id,
            classroom_members: (d.classroom_members || []).filter((id: string) => id !== user.id),
          }))
        );
        for (const deck of decks) {
          const nextMembers = (deck.classroom_members || []).filter((id: string) => id !== user.id);
          await syncDeckCards(deck, nextMembers);
        }
      }

      return Response.json({ left: true });
    }

    // ------------------------------------------------------- delete (group)
    if (action === "deleteGroup") {
      const gate = await requireMember(body?.groupId);
      if (gate.response) return gate.response;
      const group = gate.group;

      if (group.created_by_id !== user.id && user.role !== "admin") {
        return Response.json({ error: "Only the group's creator can delete it." }, { status: 403 });
      }

      const decks = await decksInGroup(group.id);
      if (decks.length) {
        await svc.entities.Deck.bulkUpdate(
          decks.map((d: any) => ({
            id: d.id,
            classroom_id: "",
            classroom_name: "",
            classroom_members: [],
          }))
        );
        for (const deck of decks) {
          await syncDeckCards({ ...deck, classroom_members: [] }, []);
        }
      }

      await svc.entities.GroupPost.deleteMany({ classroom_id: group.id });
      await svc.entities.GroupSession.deleteMany({ classroom_id: group.id });
      await svc.entities.ClassroomMembership.deleteMany({ classroom_id: group.id });
      await svc.entities.Classroom.delete(group.id);

      return Response.json({ deleted: true });
    }

    // ------------------------------------------------------------- addDeck
    if (action === "addDeck") {
      const gate = await requireMember(body?.groupId);
      if (gate.response) return gate.response;
      const group = gate.group;

      const deck = await svc.entities.Deck.get(String(body?.deckId || "")).catch((e: any) =>
        e.status === 404 ? null : Promise.reject(e)
      );
      if (!deck) return Response.json({ error: "Set not found." }, { status: 404 });
      if (!isOwnerOrAdmin(deck)) {
        return Response.json({ error: "You can only share sets you own." }, { status: 403 });
      }

      const memberIds = group.member_user_ids || [];
      // Sharing a set with a group always makes it private to that group.
      const updated = await svc.entities.Deck.update(deck.id, {
        classroom_id: group.id,
        classroom_name: group.name,
        classroom_members: memberIds,
        is_public: false,
        visibility: "private",
      });
      await syncDeckCards(updated, memberIds);

      return Response.json({ deck: updated });
    }

    // ---------------------------------------------------------- removeDeck
    if (action === "removeDeck") {
      const gate = await requireMember(body?.groupId);
      if (gate.response) return gate.response;
      const group = gate.group;

      const deck = await svc.entities.Deck.get(String(body?.deckId || "")).catch((e: any) =>
        e.status === 404 ? null : Promise.reject(e)
      );
      if (!deck) return Response.json({ error: "Set not found." }, { status: 404 });
      if (deck.classroom_id !== group.id) {
        return Response.json({ error: "That set isn't shared with this group." }, { status: 400 });
      }
      if (!isOwnerOrAdmin(deck)) {
        return Response.json({ error: "Only the set's owner can remove it." }, { status: 403 });
      }

      const updated = await svc.entities.Deck.update(deck.id, {
        classroom_id: "",
        classroom_name: "",
        classroom_members: [],
      });
      await syncDeckCards({ ...updated, classroom_members: [] }, []);

      return Response.json({ removed: true });
    }

    // ------------------------------------------------------------- members
    if (action === "members") {
      const gate = await requireMember(body?.groupId);
      if (gate.response) return gate.response;
      const group = gate.group;

      const ids = Array.isArray(group.member_user_ids) ? group.member_user_ids : [];
      const names = await namesFor(ids);

      return Response.json({
        members: ids.map((id: string) => ({
          user_id: id,
          name: names.get(id) || "Member",
          is_creator: group.created_by_id === id,
          is_me: id === user.id,
        })),
      });
    }

    // --------------------------------------------------------- leaderboard
    if (action === "leaderboard") {
      const gate = await requireMember(body?.groupId);
      if (gate.response) return gate.response;
      const group = gate.group;

      const period = body?.period === "all" ? "all" : "week";
      const members: string[] = Array.isArray(group.member_user_ids) ? group.member_user_ids : [];
      const decks = await decksInGroup(group.id);
      const deckIds = decks.map((d: any) => d.id);

      if (!deckIds.length || !members.length) {
        return Response.json({ rows: [], period, total_members: members.length });
      }

      const sessions = await svc.entities.StudySession.filter(
        { deck_id: { $in: deckIds } },
        "-created_date",
        1000
      );

      // Monday 00:00 in the caller's local time, as a UTC instant.
      const offset = Number(body?.tz_offset_minutes) || 0;
      let since = 0;
      if (period === "week") {
        const shifted = new Date(Date.now() + offset * 60000);
        const dow = (shifted.getUTCDay() + 6) % 7;
        since =
          Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate() - dow) -
          offset * 60000;
      }

      const tally = new Map<string, { correct: number; answered: number; points: number }>();
      members.forEach((id) => tally.set(id, { correct: 0, answered: 0, points: 0 }));

      (Array.isArray(sessions) ? sessions : []).forEach((s: any) => {
        const row = tally.get(s.created_by_id);
        if (!row) return;
        if (period === "week" && new Date(s.created_date).getTime() < since) return;
        const answered = Math.max(0, Math.round(Number(s.cards_studied) || 0));
        // A session can never score more correct answers than it answered, and
        // never contributes negative points.
        const correct = Math.min(Math.max(0, Math.round(Number(s.score) || 0)), answered);
        row.correct += correct;
        row.answered += answered;
        row.points += correct * 5 + (answered - correct);
      });

      const names = await namesFor(members);
      const rows = [...tally.entries()]
        .map(([id, value]) => ({
          user_id: id,
          name: names.get(id) || "Member",
          points: value.points,
          correct: value.correct,
          answered: value.answered,
          is_me: id === user.id,
        }))
        .sort(
          (a, b) =>
            b.points - a.points ||
            b.correct - a.correct ||
            a.name.localeCompare(b.name)
        );

      return Response.json({ rows, period, total_members: members.length });
    }

    // ---------------------------------------------------------------- feed
    if (action === "feed") {
      const gate = await requireMember(body?.groupId);
      if (gate.response) return gate.response;
      const group = gate.group;

      const posts = await svc.entities.GroupPost.filter(
        { classroom_id: group.id },
        "-created_date",
        100
      );
      const list = (Array.isArray(posts) ? posts : []).slice().sort((a: any, b: any) => {
        if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
        return new Date(b.created_date).getTime() - new Date(a.created_date).getTime();
      });

      return Response.json({
        posts: list.map((p: any) => ({
          id: p.id,
          body: p.body || "",
          author_name: p.author_name || "Member",
          pinned: !!p.pinned,
          created_date: p.created_date,
          can_delete:
            p.author_user_id === user.id || group.created_by_id === user.id || user.role === "admin",
        })),
        can_pin: group.created_by_id === user.id || user.role === "admin",
      });
    }

    // ---------------------------------------------------------------- post
    if (action === "post") {
      const gate = await requireMember(body?.groupId);
      if (gate.response) return gate.response;
      const group = gate.group;

      const text = String(body?.body || "").trim().slice(0, 500);
      if (!text) return Response.json({ error: "Write something first." }, { status: 400 });
      if (await isBanned()) {
        return Response.json({ error: "Your account can't post right now." }, { status: 403 });
      }

      const post = await svc.entities.GroupPost.create({
        classroom_id: group.id,
        body: text,
        author_name: await displayName(),
        author_user_id: user.id,
        pinned: false,
      });

      return Response.json({
        post: {
          id: post.id,
          body: post.body,
          author_name: post.author_name,
          pinned: false,
          created_date: post.created_date,
          can_delete: true,
        },
      });
    }

    // ---------------------------------------------------------- deletePost
    if (action === "deletePost") {
      const gate = await requireMember(body?.groupId);
      if (gate.response) return gate.response;
      const group = gate.group;

      const post = await svc.entities.GroupPost.get(String(body?.postId || "")).catch((e: any) =>
        e.status === 404 ? null : Promise.reject(e)
      );
      if (!post || post.classroom_id !== group.id) {
        return Response.json({ error: "Post not found." }, { status: 404 });
      }
      if (
        post.author_user_id !== user.id &&
        group.created_by_id !== user.id &&
        user.role !== "admin"
      ) {
        return Response.json({ error: "You can't delete that post." }, { status: 403 });
      }

      await svc.entities.GroupPost.delete(post.id);
      return Response.json({ deleted: true });
    }

    // ------------------------------------------------------------- pinPost
    if (action === "pinPost") {
      const gate = await requireMember(body?.groupId);
      if (gate.response) return gate.response;
      const group = gate.group;

      if (group.created_by_id !== user.id && user.role !== "admin") {
        return Response.json({ error: "Only the group's creator can pin posts." }, { status: 403 });
      }

      const post = await svc.entities.GroupPost.get(String(body?.postId || "")).catch((e: any) =>
        e.status === 404 ? null : Promise.reject(e)
      );
      if (!post || post.classroom_id !== group.id) {
        return Response.json({ error: "Post not found." }, { status: 404 });
      }

      const updated = await svc.entities.GroupPost.update(post.id, { pinned: !!body?.pinned });
      return Response.json({ post: { id: updated.id, pinned: !!updated.pinned } });
    }

    // ------------------------------------------------------------ sessions
    if (action === "sessions") {
      const gate = await requireMember(body?.groupId);
      if (gate.response) return gate.response;
      const group = gate.group;

      const sessions = await svc.entities.GroupSession.filter(
        { classroom_id: group.id },
        "starts_at",
        200
      );
      const canManage = group.created_by_id === user.id || user.role === "admin";

      return Response.json({
        sessions: (Array.isArray(sessions) ? sessions : []).map((s: any) => ({
          id: s.id,
          deck_id: s.deck_id,
          deck_title: s.deck_title || "",
          mode: s.mode || "flashcards",
          starts_at: s.starts_at,
          created_by_name: s.created_by_name || "Member",
          can_delete: canManage,
        })),
      });
    }

    // ------------------------------------------------------------ schedule
    if (action === "schedule") {
      const gate = await requireMember(body?.groupId);
      if (gate.response) return gate.response;
      const group = gate.group;

      const mode = MODES.includes(String(body?.mode)) ? String(body.mode) : "flashcards";
      const startsAt = String(body?.starts_at || "");
      if (!startsAt || Number.isNaN(new Date(startsAt).getTime())) {
        return Response.json({ error: "Pick a date and time." }, { status: 400 });
      }
      // Allow a minute of clock skew between the browser and the server.
      if (new Date(startsAt).getTime() < Date.now() - 60_000) {
        return Response.json({ error: "Pick a date and time in the future." }, { status: 400 });
      }

      const deck = await svc.entities.Deck.get(String(body?.deckId || "")).catch((e: any) =>
        e.status === 404 ? null : Promise.reject(e)
      );
      if (!deck || deck.classroom_id !== group.id) {
        return Response.json({ error: "Pick one of this group's sets." }, { status: 400 });
      }

      const session = await svc.entities.GroupSession.create({
        classroom_id: group.id,
        deck_id: deck.id,
        deck_title: deck.title || "",
        mode,
        starts_at: new Date(startsAt).toISOString(),
        created_by_name: await displayName(),
      });

      return Response.json({
        session: {
          id: session.id,
          deck_id: session.deck_id,
          deck_title: session.deck_title,
          mode: session.mode,
          starts_at: session.starts_at,
          created_by_name: session.created_by_name,
          can_delete: group.created_by_id === user.id || user.role === "admin",
        },
      });
    }

    // ------------------------------------------------------- deleteSession
    if (action === "deleteSession") {
      const gate = await requireMember(body?.groupId);
      if (gate.response) return gate.response;
      const group = gate.group;

      if (group.created_by_id !== user.id && user.role !== "admin") {
        return Response.json(
          { error: "Only the group's creator can delete a session." },
          { status: 403 }
        );
      }

      const session = await svc.entities.GroupSession.get(String(body?.sessionId || "")).catch(
        (e: any) => (e.status === 404 ? null : Promise.reject(e))
      );
      if (!session || session.classroom_id !== group.id) {
        return Response.json({ error: "Session not found." }, { status: 404 });
      }

      await svc.entities.GroupSession.delete(session.id);
      return Response.json({ deleted: true });
    }

    return Response.json({ error: "Unknown action." }, { status: 400 });
  } catch (error: any) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}