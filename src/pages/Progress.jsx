import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Flame, CalendarDays, Layers, Target, GraduationCap, CalendarClock } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useDueCounts } from "@/hooks/useDueCounts";
import ActivityGrid from "@/components/progress/ActivityGrid";
import { localDayKey, startOfLocalDay } from "@/lib/srs";
import { loadAll } from "@/lib/query";
import LoadError from "@/components/LoadError";

const MODE_LABELS = {
  flashcards: "Flashcards",
  quiz: "Practice",
  type: "Type",
  test: "Test",
  grid: "Grid",
  speaking: "Speaking",
  smart: "Smart review",
};

function buildStreaks(dayKeys) {
  const sorted = [...dayKeys].sort();
  let longest = 0;
  let run = 0;
  let prev = null;
  sorted.forEach((key) => {
    const [y, m, d] = key.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    if (prev) {
      const diff = Math.round((date - prev) / 86400000);
      run = diff === 1 ? run + 1 : 1;
    } else {
      run = 1;
    }
    longest = Math.max(longest, run);
    prev = date;
  });

  let current = 0;
  const cursor = startOfLocalDay();
  if (!dayKeys.has(localDayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (dayKeys.has(localDayKey(cursor))) {
    current += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return { current, longest };
}

function Tile({ icon: Icon, label, value, hint, index = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.05 }}
      className="border border-blue-100 dark:border-blue-900/40 bg-card rounded-xl p-5"
    >
      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        <Icon className="w-3.5 h-3.5 text-primary" /> {label}
      </span>
      <p className="mt-2 font-display text-3xl text-foreground leading-none">{value}</p>
      {hint && <p className="mt-1.5 font-body text-xs text-muted-foreground">{hint}</p>}
    </motion.div>
  );
}

export default function Progress() {
  const { user } = useAuth();
  const dueCounts = useDueCounts(user);
  const [sessions, setSessions] = useState([]);
  const [completions, setCompletions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(false);
      try {
        // Both lists feed the counters below, so a failure is an error state —
        // never "your progress will appear here after your first session".
        const [sess, comps] = await Promise.all([
          loadAll(() => base44.entities.StudySession.list("-created_date", 500)),
          loadAll(() => base44.entities.AssignmentCompletion.filter({ student_email: user.email })),
        ]);
        if (cancelled) return;
        setSessions(sess || []);
        setCompletions(comps || []);
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [user?.id, reloadKey]);

  const reload = () => setReloadKey((k) => k + 1);

  const dueTotal = Object.values(dueCounts).reduce((a, b) => a + b, 0);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 md:px-8 py-12 font-mono text-xs uppercase tracking-widest text-muted-foreground">
        Loading…
      </div>
    );
  }

  const cardsByDay = {};
  const deckIds = new Set();
  const modeTotals = {};
  let totalCards = 0;

  sessions.forEach((s) => {
    const count = s.cards_studied || 0;
    const key = localDayKey(s.created_date);
    cardsByDay[key] = (cardsByDay[key] || 0) + count;
    totalCards += count;
    if (s.deck_id) deckIds.add(s.deck_id);
    const m = modeTotals[s.mode] || { cards: 0, sessions: 0 };
    modeTotals[s.mode] = { cards: m.cards + count, sessions: m.sessions + 1 };
  });

  const { current: streak, longest } = buildStreaks(new Set(Object.keys(cardsByDay)));

  const weekStart = startOfLocalDay();
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7)); // Monday
  const cardsThisWeek = sessions.reduce((sum, s) => {
    const at = new Date(s.created_date).getTime();
    return at >= weekStart.getTime() ? sum + (s.cards_studied || 0) : sum;
  }, 0);

  const completedAssignments = completions.filter((c) => c.status === "completed").length;
  const modeRows = Object.entries(modeTotals).sort((a, b) => b[1].cards - a[1].cards);

  return (
    <div className="max-w-4xl mx-auto px-4 md:px-8 py-8 md:py-12">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Your progress</span>
          <h1 className="mt-1 font-display text-4xl text-foreground tracking-tight">Study record</h1>
        </div>
        <Link to="/mocks" className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-primary hover:underline">
          <GraduationCap className="w-3.5 h-3.5" /> Mock revision sets →
        </Link>
      </div>

      {error ? (
        <LoadError message="Couldn't load your study record." onRetry={reload} className="mt-8" />
      ) : sessions.length === 0 ? (
        <div className="mt-8 border border-dashed border-border rounded-xl p-10 text-center">
          <Target className="w-8 h-8 text-muted-foreground mx-auto mb-4" />
          <p className="font-body text-sm text-muted-foreground">
            Your progress will appear here after your first study session.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link to="/" className="px-5 py-2.5 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest rounded-md">
              Browse decks
            </Link>
            {dueTotal > 0 && (
              <Link to="/review" className="px-5 py-2.5 border border-border font-mono text-xs uppercase tracking-widest rounded-md hover:border-primary">
                {dueTotal} due today
              </Link>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-2 lg:grid-cols-3 gap-4">
            <Tile
              icon={Flame}
              label="Current streak"
              value={`${streak} ${streak === 1 ? "day" : "days"}`}
              hint={streak > 0 ? "Keep it going today." : "Study today to start one."}
              index={0}
            />
            <Tile icon={CalendarDays} label="Longest streak" value={`${longest} ${longest === 1 ? "day" : "days"}`} index={1} />
            <Tile icon={Layers} label="Cards this week" value={cardsThisWeek} hint="Since Monday" index={2} />
            <Tile icon={Target} label="Cards reviewed" value={totalCards} hint="All time" index={3} />
            <Tile icon={Layers} label="Decks studied" value={deckIds.size} index={4} />
            <Tile
              icon={CalendarClock}
              label="Due today"
              value={dueTotal}
              hint={dueTotal > 0 ? "Start a smart review." : "Nothing due."}
              index={5}
            />
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Link
              to="/review"
              className="flex items-center justify-between gap-3 border border-primary/40 bg-blue-50/60 dark:bg-blue-950/20 rounded-xl p-5 hover:border-primary transition-colors"
            >
              <div>
                <p className="font-display text-xl text-foreground">Smart review</p>
                <p className="font-body text-sm text-muted-foreground">
                  {dueTotal > 0 ? `${dueTotal} due today` : "Nothing due in your sets."}
                </p>
              </div>
              <CalendarClock className="w-4 h-4 text-primary shrink-0" />
            </Link>
            <div className="flex items-center justify-between gap-3 border border-border bg-card rounded-xl p-5">
              <div>
                <p className="font-display text-xl text-foreground">Assignments done</p>
                <p className="font-body text-sm text-muted-foreground">{completedAssignments} completed</p>
              </div>
              <GraduationCap className="w-4 h-4 text-muted-foreground shrink-0" />
            </div>
          </div>

          <section className="mt-8">
            <div className="mb-3">
              <h2 className="font-display text-2xl text-foreground">Last 12 weeks</h2>
              <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mt-1">
                Cards reviewed per day
              </p>
            </div>
            <div className="border border-border bg-card rounded-xl p-4">
              <ActivityGrid days={cardsByDay} />
            </div>
          </section>

          <section className="mt-8">
            <div className="mb-3">
              <h2 className="font-display text-2xl text-foreground">By mode</h2>
              <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mt-1">
                Where your study time goes
              </p>
            </div>
            <div className="border border-border bg-card rounded-xl divide-y divide-border">
              {modeRows.map(([mode, totals]) => (
                <div key={mode} className="flex items-center justify-between px-5 py-3">
                  <span className="font-body text-sm text-foreground">{MODE_LABELS[mode] || mode}</span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {totals.cards} cards · {totals.sessions} {totals.sessions === 1 ? "session" : "sessions"}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}