import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Lock, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { isGroup, groupAction, groupError } from "@/lib/studyGroups";
import GroupHeader from "@/components/groups/GroupHeader";
import GroupSessions from "@/components/groups/GroupSessions";
import GroupLeaderboard from "@/components/groups/GroupLeaderboard";
import GroupDecks from "@/components/groups/GroupDecks";
import GroupFeed from "@/components/groups/GroupFeed";
import GroupMembers from "@/components/groups/GroupMembers";

export default function GroupDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [group, setGroup] = useState(null);
  const [state, setState] = useState("loading");
  const [decks, setDecks] = useState([]);
  const [decksLoading, setDecksLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const record = await base44.entities.Classroom.get(id);
        if (cancelled) return;
        if (!record || !isGroup(record)) {
          setState("missing");
          return;
        }
        setGroup(record);
        setState("ready");
      } catch {
        if (!cancelled) setState("private");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const loadDecks = async () => {
    try {
      const list = await base44.entities.Deck.filter({ classroom_id: id }, "-created_date", 100);
      setDecks(list || []);
    } catch {
      setDecks([]);
    } finally {
      setDecksLoading(false);
    }
  };

  useEffect(() => {
    if (state === "ready") loadDecks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, id]);

  const leave = async () => {
    if (!window.confirm("Leave this group? You'll lose access to its sets.")) return;
    try {
      await groupAction("leave", { groupId: id });
      navigate("/groups");
    } catch (e) {
      setError(groupError(e, "Couldn't leave the group."));
    }
  };

  const remove = async () => {
    if (!window.confirm("Delete this group? Sets shared with it stay in their owners' decks.")) return;
    try {
      await groupAction("deleteGroup", { groupId: id });
      navigate("/groups");
    } catch (e) {
      setError(groupError(e, "Couldn't delete the group."));
    }
  };

  if (state === "loading") {
    return (
      <div className="min-h-[60vh] flex items-center justify-center font-mono text-xs uppercase tracking-widest text-muted-foreground">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading…
      </div>
    );
  }

  if (state === "private" || state === "missing") {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <Lock className="w-10 h-10 text-muted-foreground mx-auto mb-4" />
        <h1 className="font-display text-2xl text-foreground">This group is private.</h1>
        <p className="mt-2 font-body text-sm text-muted-foreground">Ask a member for the join code.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            to="/join"
            className="px-4 py-2.5 bg-primary text-primary-foreground font-mono text-[11px] uppercase tracking-widest rounded-md"
          >
            Enter a code
          </Link>
          <Link
            to="/groups"
            className="px-4 py-2.5 border border-border font-mono text-[11px] uppercase tracking-widest rounded-md hover:border-primary transition-colors"
          >
            My groups
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-8 py-8 md:py-12">
      <Link
        to="/groups"
        className="font-mono text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground"
      >
        ← Study groups
      </Link>

      <div className="mt-5">
        <GroupHeader group={group} onLeave={leave} onDelete={remove} />
      </div>

      {error && <p className="mt-4 font-body text-sm text-destructive">{error}</p>}

      <div className="mt-6 space-y-6">
        <GroupSessions groupId={id} decks={decks} />
        <GroupLeaderboard groupId={id} />
        <GroupDecks groupId={id} decks={decks} loading={decksLoading} onChanged={loadDecks} />
        <GroupFeed groupId={id} />
        <GroupMembers groupId={id} />
      </div>
    </div>
  );
}