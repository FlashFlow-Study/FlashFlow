import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, Plus, Play, Loader2, Trash2, ChevronDown } from "lucide-react";
import { groupAction, groupError, modeLabel, sessionDate, relativeWhen } from "@/lib/studyGroups";
import ScheduleSessionDialog from "@/components/groups/ScheduleSessionDialog";

export default function GroupSessions({ groupId, decks }) {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [scheduling, setScheduling] = useState(false);
  const [showPast, setShowPast] = useState(false);

  const load = async () => {
    try {
      const data = await groupAction("sessions", { groupId });
      setSessions(data.sessions || []);
      setError("");
    } catch (e) {
      setError(groupError(e, "Couldn't load sessions."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId]);

  const now = Date.now();
  const upcoming = sessions
    .filter((s) => new Date(s.starts_at).getTime() >= now)
    .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
  const past = sessions
    .filter((s) => new Date(s.starts_at).getTime() < now)
    .sort((a, b) => new Date(b.starts_at) - new Date(a.starts_at));

  const remove = async (sessionId) => {
    try {
      await groupAction("deleteSession", { groupId, sessionId });
      load();
    } catch (e) {
      setError(groupError(e, "Couldn't delete that session."));
    }
  };

  const SessionRow = ({ session, isPast }) => (
    <div className="flex flex-wrap items-center justify-between gap-3 p-4 border border-border rounded-md">
      <div className="min-w-0">
        <p className="font-display text-lg text-foreground truncate">{session.deck_title || "Study session"}</p>
        <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mt-0.5">
          {modeLabel(session.mode)} · {sessionDate(session.starts_at)}
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {!isPast && (
          <span className="font-mono text-[10px] uppercase tracking-widest text-primary">
            {relativeWhen(session.starts_at)}
          </span>
        )}
        <Link
          to={`/study/${session.deck_id}/${session.mode}`}
          className="inline-flex items-center gap-1.5 px-3 py-2 bg-primary text-primary-foreground font-mono text-[10px] uppercase tracking-widest hover:opacity-90 transition-opacity rounded-md"
        >
          <Play className="w-3 h-3" /> Study now
        </Link>
        {session.can_delete && (
          <button
            onClick={() => remove(session.id)}
            aria-label="Delete session"
            className="p-2 border border-border text-muted-foreground hover:text-destructive hover:border-destructive transition-colors rounded-md"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <section className="p-5 bg-card border border-border rounded-xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl text-foreground">Study sessions</h2>
        <button
          onClick={() => setScheduling(true)}
          disabled={!decks.length}
          className="inline-flex items-center gap-1.5 px-3 py-2 border border-border font-mono text-[10px] uppercase tracking-widest hover:border-primary transition-colors rounded-md disabled:opacity-40"
        >
          <Plus className="w-3.5 h-3.5" /> Schedule a session
        </button>
      </div>

      {loading ? (
        <div className="py-8 text-center font-mono text-xs uppercase tracking-widest text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin mx-auto mb-2" /> Loading…
        </div>
      ) : error ? (
        <p className="mt-3 font-body text-sm text-destructive">{error}</p>
      ) : (
        <>
          {upcoming.length === 0 ? (
            <p className="mt-3 font-body text-sm text-muted-foreground">
              No sessions scheduled. Pick a set and a time and everyone here will see it.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {upcoming.map((s) => (
                <SessionRow key={s.id} session={s} />
              ))}
            </div>
          )}

          {past.length > 0 && (
            <div className="mt-4">
              <button
                onClick={() => setShowPast((v) => !v)}
                className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"
              >
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showPast ? "rotate-180" : ""}`} />
                Past ({past.length})
              </button>
              {showPast && (
                <div className="mt-2 space-y-2 opacity-70">
                  {past.map((s) => (
                    <SessionRow key={s.id} session={s} isPast />
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {!decks.length && !loading && (
        <p className="mt-3 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          <CalendarClock className="w-3 h-3" /> Share a set with the group to schedule a session.
        </p>
      )}

      <ScheduleSessionDialog
        open={scheduling}
        onOpenChange={setScheduling}
        groupId={groupId}
        decks={decks}
        onScheduled={load}
      />
    </section>
  );
}