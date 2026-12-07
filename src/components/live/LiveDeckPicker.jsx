import React, { useEffect, useState } from "react";
import { Search, Star, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function DeckRow({ deck, selected, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(deck)}
      className={`text-left p-4 border rounded-md transition-colors ${
        selected ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-display text-lg text-foreground">{deck.title}</p>
        {deck.is_public ? (
          <span className="mt-1 shrink-0 font-mono text-[9px] uppercase tracking-widest text-primary border border-blue-200 dark:border-blue-800 rounded px-1.5 py-0.5">
            Public
          </span>
        ) : null}
      </div>
      {deck.description && (
        <p className="mt-1 font-body text-xs text-muted-foreground line-clamp-2">{deck.description}</p>
      )}
    </button>
  );
}

/**
 * Deck chooser for live games: a search box over the library plus the
 * highest-rated public sets, so the page never lists every deck.
 */
export default function LiveDeckPicker({ selectedDeck, onSelect }) {
  const { user } = useAuth();
  const [popular, setPopular] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);

  // Highest-rated public decks only — the library is never loaded in full.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const stats = await base44.entities.DeckRating.aggregate({
          groupBy: "deck_id",
          avg: ["rating"],
        }).catch(() => null);
        const rows = (stats?.rows || [])
          .filter((r) => r.avg_rating > 0)
          .sort((a, b) => b.avg_rating - a.avg_rating || b.count - a.count)
          .slice(0, 24);
        if (!rows.length) {
          if (!cancelled) setPopular([]);
          return;
        }
        const decks = await base44.entities.Deck.filter(
          { id: { $in: rows.map((r) => r.deck_id) }, is_public: true },
          undefined,
          24
        );
        if (cancelled) return;
        const byId = new Map(decks.map((d) => [d.id, d]));
        setPopular(
          rows
            .filter((r) => byId.has(r.deck_id))
            .slice(0, 8)
            .map((r) => ({ deck: byId.get(r.deck_id), avg: r.avg_rating, count: r.count }))
        );
      } catch {
        if (!cancelled) setPopular([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [user?.id]);

  // Debounced server-side search so the page scales with the library.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults(null);
      setSearching(false);
      return undefined;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      const rx = { $regex: escapeRegex(q), $options: "i" };
      try {
        const found = await base44.entities.Deck.filter(
          { $or: [{ title: rx }, { description: rx }] },
          "-created_date",
          24
        );
        if (!cancelled) setResults(found);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query]);

  const selectedId = selectedDeck?.id;

  return (
    <div className="mt-8">
      <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-3">Choose a deck</p>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search decks…"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          className="w-full pl-9 pr-3 py-2.5 bg-card border border-border font-body text-sm focus:outline-none focus:border-primary rounded-md"
        />
        {searching && (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground animate-spin" />
        )}
      </div>

      {selectedDeck && (
        <p className="mt-3 font-mono text-[10px] uppercase tracking-widest text-primary">
          Selected · {selectedDeck.title}
        </p>
      )}

      {results !== null ? (
        <div className="mt-4">
          {searching && results.length === 0 ? (
            <p className="font-body text-sm text-muted-foreground">Searching…</p>
          ) : results.length === 0 ? (
            <p className="font-body text-sm text-muted-foreground">No decks match “{query.trim()}”.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {results.map((d) => (
                <DeckRow key={d.id} deck={d} selected={selectedId === d.id} onSelect={onSelect} />
              ))}
            </div>
          )}
        </div>
      ) : loading ? (
        <p className="mt-4 font-body text-sm text-muted-foreground">Loading decks…</p>
      ) : popular.length === 0 ? (
        <p className="mt-4 font-body text-sm text-muted-foreground">
          No popular sets yet — search for a deck by name.
        </p>
      ) : (
        <div className="mt-4">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-2">
            Popular sets
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {popular.map(({ deck, avg, count }) => (
              <button
                key={deck.id}
                type="button"
                onClick={() => onSelect(deck)}
                className={`text-left p-4 border rounded-md transition-colors ${
                  selectedId === deck.id ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary"
                }`}
              >
                <p className="font-display text-lg text-foreground">{deck.title}</p>
                {deck.description && (
                  <p className="mt-1 font-body text-xs text-muted-foreground line-clamp-2">{deck.description}</p>
                )}
                <p className="mt-2 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                  {avg.toFixed(1)} · {count} rating{count === 1 ? "" : "s"}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}