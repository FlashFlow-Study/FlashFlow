import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Loader2, Pin, Layers } from "lucide-react";
import { base44 } from "@/api/base44Client";
import DeckCard from "@/components/DeckCard";
import { useVerifications } from "@/hooks/useVerifications";
import UserBadges from "@/components/UserBadges";
import { deckOwnerId } from "@/lib/deckOwnership";
import { personName } from "@/lib/personName";
import { loadAll } from "@/lib/query";
import { useSeo } from "@/lib/useSeo";
import LoadError from "@/components/LoadError";

/** Public creator page: a creator's public decks, pinned first. */
export default function Creator() {
  const { userId } = useParams();
  const [profile, setProfile] = useState(null);
  const [decks, setDecks] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const { badges } = useVerifications([userId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(false);
      try {
        const [profiles, allDecks] = await Promise.all([
          loadAll(() => base44.entities.Profile.filter({ user_id: userId })),
          loadAll(() => base44.entities.Deck.list("-created_date", 200)),
        ]);
        if (cancelled) return;
        setProfile(profiles[0] || null);
        const publicDecks = allDecks.filter(
          (d) => deckOwnerId(d) === userId && d.is_public && !d.classroom_id
        );
        setDecks(publicDecks);
        const c = {};
        const ids = publicDecks.map((d) => d.id);
        if (ids.length) {
          try {
            const cards = await loadAll(() =>
              base44.entities.Card.filter({ deck_id: { $in: ids } }, undefined, 1000)
            );
            cards.forEach((card) => { c[card.deck_id] = (c[card.deck_id] || 0) + 1; });
          } catch { /* counts are decorative */ }
        }
        if (!cancelled) setCounts(c);
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [userId, reloadKey]);

  const displayName = personName(profile) || "Creator";
  useSeo(
    `${displayName} — public decks | FlashFlow`,
    `Browse the public flashcard sets published by ${displayName} on FlashFlow.`
  );

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  const pinnedIds = profile?.pinned_deck_ids || [];
  const pinned = pinnedIds.map((id) => decks.find((d) => d.id === id)).filter(Boolean);
  const rest = decks.filter((d) => !pinnedIds.includes(d.id));

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-8 py-8 md:py-12">
      <Link to="/search" className="font-mono text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground">
        ← Browse decks
      </Link>

      <div className="mt-6 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 border border-blue-100 dark:border-blue-900/50 rounded-xl p-6 md:p-8 shadow-sm">
        <div className="flex items-center gap-5">
          <span className="w-16 h-16 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-display text-2xl font-bold shrink-0">
            {displayName.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display text-3xl md:text-4xl font-bold text-foreground tracking-tight">
                {displayName}
              </h1>
              <UserBadges verified={badges(userId).verified} admin={badges(userId).admin} />
            </div>
            <p className="mt-1 font-mono text-xs uppercase tracking-widest text-muted-foreground">
              {decks.length} public {decks.length === 1 ? "set" : "sets"}
            </p>
          </div>
        </div>
      </div>

      {error ? (
        <LoadError
          message="Couldn't load this creator's sets."
          onRetry={() => setReloadKey((k) => k + 1)}
          className="py-16"
        />
      ) : !decks.length ? (
        <div className="mt-8 py-16 text-center border border-dashed border-border rounded-md">
          <Layers className="w-8 h-8 text-muted-foreground mx-auto mb-4" />
          <p className="font-body text-sm text-muted-foreground">No public sets yet.</p>
        </div>
      ) : (
        <>
          {pinned.length > 0 && (
            <section className="mt-8">
              <h2 className="font-display text-2xl font-bold text-foreground mb-4 inline-flex items-center gap-2">
                <Pin className="w-4 h-4 text-primary" /> Pinned
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {pinned.map((d, i) => (
                  <DeckCard key={d.id} deck={d} index={i} cardCount={counts[d.id]} />
                ))}
              </div>
            </section>
          )}

          <section className="mt-8">
            <h2 className="font-display text-2xl font-bold text-foreground mb-4">Public sets</h2>
            {rest.length === 0 ? (
              <p className="font-body text-sm text-muted-foreground">Every public set is pinned above.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {rest.map((d, i) => (
                  <DeckCard key={d.id} deck={d} index={i} cardCount={counts[d.id]} />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}