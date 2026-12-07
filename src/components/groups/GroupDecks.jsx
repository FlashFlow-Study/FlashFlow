import React, { useEffect, useState } from "react";
import { Plus, Loader2, Layers } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { isDeckOwner } from "@/lib/deckOwnership";
import DeckCard from "@/components/DeckCard";
import AddDeckDialog from "@/components/groups/AddDeckDialog";
import { groupAction, groupError } from "@/lib/studyGroups";

export default function GroupDecks({ groupId, decks, loading, onChanged }) {
  const { user } = useAuth();
  const [counts, setCounts] = useState({});
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const ids = (decks || []).map((d) => d.id);
    if (!ids.length) {
      setCounts({});
      return;
    }
    let cancelled = false;
    base44.entities.Card.filter({ deck_id: { $in: ids } }, undefined, 1000)
      .then((cards) => {
        if (cancelled) return;
        const map = {};
        (cards || []).forEach((card) => {
          map[card.deck_id] = (map[card.deck_id] || 0) + 1;
        });
        setCounts(map);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [decks]);

  const remove = async (deckId) => {
    setError("");
    try {
      await groupAction("removeDeck", { groupId, deckId });
      onChanged?.();
    } catch (e) {
      setError(groupError(e, "Couldn't remove that set."));
    }
  };

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="font-display text-2xl text-foreground">Shared sets</h2>
        <button
          onClick={() => setAdding(true)}
          className="inline-flex items-center gap-1.5 px-3 py-2 border border-border font-mono text-[10px] uppercase tracking-widest hover:border-primary transition-colors rounded-md"
        >
          <Plus className="w-3.5 h-3.5" /> Add a set
        </button>
      </div>

      {error && <p className="mb-3 font-body text-sm text-destructive">{error}</p>}

      {loading ? (
        <div className="py-8 text-center font-mono text-xs uppercase tracking-widest text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin mx-auto mb-2" /> Loading…
        </div>
      ) : !decks.length ? (
        <div className="p-8 border border-dashed border-border rounded-md text-center">
          <Layers className="w-7 h-7 text-muted-foreground mx-auto mb-3" />
          <p className="font-body text-sm text-muted-foreground">
            No sets shared yet. Add one of your own so everyone can revise from it.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {decks.map((deck, i) => (
            <div key={deck.id}>
              <DeckCard deck={deck} index={i} cardCount={counts[deck.id]} />
              {isDeckOwner(deck, user) && (
                <button
                  onClick={() => remove(deck.id)}
                  className="mt-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground hover:text-destructive transition-colors"
                >
                  Remove from group
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <AddDeckDialog
        open={adding}
        onOpenChange={setAdding}
        groupId={groupId}
        existingIds={(decks || []).map((d) => d.id)}
        onAdded={onChanged}
      />
    </section>
  );
}