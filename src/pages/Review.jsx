import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CalendarClock, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import SmartReviewMode from "@/components/study/SmartReviewMode";
import ReviewDeckPicker from "@/components/review/ReviewDeckPicker";
import { loadAllDueQueue, saveReview, invalidateDueCounts } from "@/lib/srsQueue";
import { loadExcludedDeckIds, setDeckIncluded, setDecksIncluded } from "@/lib/reviewSettings";

/**
 * Cross-deck Smart review: every due card across the user's own sets, oldest
 * due first, minus any set they left out. Reachable from the home due card.
 */
export default function Review() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [queue, setQueue] = useState(null);
  const [deckList, setDeckList] = useState([]);
  const [included, setIncluded] = useState(new Set());
  const [pickerBusy, setPickerBusy] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);
  const createdRef = useRef({});
  const talliesRef = useRef({});
  const decksRef = useRef(new Map());
  const gradedRef = useRef(false);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    (async () => {
      try {
        const [res, excluded] = await Promise.all([
          loadAllDueQueue(user),
          loadExcludedDeckIds(user),
        ]);
        if (cancelled) return;
        decksRef.current = res.decks;
        const ids = res.reviewDeckIds || [];
        const titles = new Map();
        if (ids.length) {
          const recs = await base44.entities.Deck
            .filter({ id: { $in: ids } }, "-created_date", 100)
            .catch(() => []);
          recs.forEach((d) => titles.set(d.id, d.title));
        }
        if (cancelled) return;
        setDeckList(
          ids.map((id) => ({
            id,
            title: titles.get(id) || res.decks.get(id)?.title || "Untitled set",
          }))
        );
        setIncluded(new Set(ids.filter((id) => !excluded.has(id))));
        setQueue(res.queue);
      } catch {
        if (!cancelled) setQueue([]);
      }
    })();
    return () => { cancelled = true; };
  }, [user?.id]);

  // Rebuild the queue after a selection change. Once the session has started the
  // change applies from the next session, so grading is never disturbed.
  const refreshQueue = async () => {
    if (gradedRef.current) return;
    const res = await loadAllDueQueue(user);
    decksRef.current = res.decks;
    setQueue(res.queue);
    setSessionKey((k) => k + 1);
  };

  const toggleDeck = async (deckId, enabled) => {
    setIncluded((prev) => {
      const next = new Set(prev);
      if (enabled) next.add(deckId);
      else next.delete(deckId);
      return next;
    });
    setPickerBusy(true);
    try {
      await setDeckIncluded(user, deckId, enabled);
    } finally {
      setPickerBusy(false);
    }
    invalidateDueCounts(user.email);
    refreshQueue();
  };

  const setAll = async (enabled) => {
    const ids = deckList.map((d) => d.id);
    setIncluded(enabled ? new Set(ids) : new Set());
    setPickerBusy(true);
    try {
      await setDecksIncluded(user, ids, enabled);
    } finally {
      setPickerBusy(false);
    }
    invalidateDueCounts(user.email);
    refreshQueue();
  };

  const recordSession = async (stats) => {
    const tallies = talliesRef.current;
    const entries = Object.entries(tallies);
    try {
      await Promise.all(
        entries.map(([deckId, t]) =>
          base44.entities.StudySession.create({
            deck_id: deckId,
            deck_title: t.title,
            mode: "smart",
            cards_studied: t.cards,
            score: t.good,
          })
        )
      );
    } catch {
      /* progress still counts on the page that follows */
    }
  };

  const handleGrade = async (item, rating) => {
    gradedRef.current = true;
    const saved = await saveReview({
      user,
      card: item.card,
      review: item.review,
      rating,
      createdThisSession: createdRef.current,
    });
    createdRef.current[item.card.id] = saved.id;
    const deckTitle = decksRef.current.get(item.card.deck_id)?.title || "";
    const t = talliesRef.current[item.card.deck_id] || { cards: 0, good: 0, title: deckTitle };
    talliesRef.current[item.card.deck_id] = {
      cards: t.cards + 1,
      good: t.good + (rating === "good" || rating === "easy" ? 1 : 0),
      title: t.title,
    };
  };

  if (!queue) {
    return (
      <div className="min-h-screen flex items-center justify-center gap-2 font-mono text-xs uppercase tracking-widest text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" /> Building your queue…
      </div>
    );
  }

  const allOff = deckList.length > 0 && included.size === 0;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="font-mono text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground">
            ← Home
          </Link>
          <span className="font-mono text-[10px] uppercase tracking-widest text-primary">Smart review</span>
        </div>
      </header>
      <main className="max-w-2xl mx-auto px-6 py-8">
        {deckList.length > 0 && (
          <div className="mb-6">
            <ReviewDeckPicker
              decks={deckList}
              included={included}
              onToggle={toggleDeck}
              onAll={setAll}
              busy={pickerBusy}
              defaultOpen={allOff}
            />
          </div>
        )}

        {allOff ? (
          <div className="text-center border border-dashed border-border rounded-md px-6 py-12">
            <CalendarClock className="w-9 h-9 text-muted-foreground mx-auto mb-4" />
            <p className="font-body text-sm text-muted-foreground">
              Every set is turned off for smart review. Turn one back on above to review your due cards.
            </p>
            <Link
              to="/my-decks"
              className="mt-5 inline-flex px-5 py-2.5 border border-border font-mono text-xs uppercase tracking-widest rounded-md hover:border-primary transition-colors"
            >
              My decks
            </Link>
          </div>
        ) : queue.length === 0 ? (
          <div className="text-center px-2 py-10">
            <CalendarClock className="w-9 h-9 text-muted-foreground mx-auto mb-4" />
            <p className="font-body text-sm text-muted-foreground max-w-sm mx-auto">
              Nothing due today. Come back tomorrow, or study anyway.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link to="/" className="px-5 py-2.5 border border-border font-mono text-xs uppercase tracking-widest rounded-md hover:border-primary">
                Back home
              </Link>
              <Link to="/my-decks" className="px-5 py-2.5 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest rounded-md">
                My decks
              </Link>
            </div>
          </div>
        ) : (
          <SmartReviewMode
            key={sessionKey}
            queue={queue}
            onGrade={handleGrade}
            onComplete={recordSession}
            onExit={() => navigate("/")}
            backLabel="Back home"
          />
        )}
      </main>
    </div>
  );
}