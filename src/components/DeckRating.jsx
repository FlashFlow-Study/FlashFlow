import React, { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";

// Stars for rating a deck from 1 to 5. Everyone can see the average; only a
// signed-in user can leave (or change) their own rating.
export default function DeckRating({ deckId, onChange }) {
  const { user } = useAuth();
  const [ratings, setRatings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hover, setHover] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!deckId) return undefined;
    let cancelled = false;
    setLoading(true);
    base44.entities.DeckRating.filter({ deck_id: deckId }, undefined, 500)
      .then((recs) => { if (!cancelled) setRatings(Array.isArray(recs) ? recs : []); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [deckId, user?.id]);

  const mine = user ? ratings.find((r) => r.created_by_id === user.id) : null;
  const count = ratings.length;
  const avg = count ? ratings.reduce((sum, r) => sum + (r.rating || 0), 0) / count : 0;
  const highlighted = hover || mine?.rating || 0;

  const rate = async (value) => {
    if (!user) {
      base44.auth.redirectToLogin(window.location.href);
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      if (mine) {
        const updated = await base44.entities.DeckRating.update(mine.id, { rating: value });
        setRatings((prev) => prev.map((r) => (r.id === mine.id ? { ...r, ...updated } : r)));
      } else {
        const rec = await base44.entities.DeckRating.create({ deck_id: deckId, rating: value });
        setRatings((prev) => [...prev, rec]);
      }
      if (onChange) onChange();
    } catch {
      /* ignore — the rating simply stays as it was */
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <div className="flex items-center" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onMouseEnter={() => setHover(n)}
            onClick={() => rate(n)}
            aria-label={`Rate ${n} out of 5`}
            title={user ? `Rate ${n} out of 5` : "Sign in to rate this deck"}
            className="p-0.5"
          >
            <Star
              className={`w-4 h-4 transition-colors ${
                highlighted >= n ? "fill-amber-400 text-amber-400" : "text-muted-foreground hover:text-amber-400"
              }`}
            />
          </button>
        ))}
      </div>
      <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        {loading
          ? "…"
          : count
            ? `${avg.toFixed(1)} · ${count} rating${count === 1 ? "" : "s"}`
            : "No ratings yet"}
      </span>
      {!user && (
        <span className="font-mono text-[10px] uppercase tracking-widest text-primary">Sign in to rate</span>
      )}
    </div>
  );
}