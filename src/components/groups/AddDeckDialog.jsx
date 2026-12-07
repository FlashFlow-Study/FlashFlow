import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { isDeckOwner } from "@/lib/deckOwnership";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { groupAction, groupError } from "@/lib/studyGroups";

export default function AddDeckDialog({ open, onOpenChange, groupId, existingIds, onAdded }) {
  const { user } = useAuth();
  const [decks, setDecks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    base44.entities.Deck.list("-created_date", 200)
      .then((list) => {
        if (cancelled) return;
        setDecks(
          (list || []).filter(
            (deck) => isDeckOwner(deck, user) && !existingIds.includes(deck.id)
          )
        );
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user?.id]);

  const add = async (deckId) => {
    setError("");
    setSavingId(deckId);
    try {
      await groupAction("addDeck", { groupId, deckId });
      setDecks((prev) => prev.filter((d) => d.id !== deckId));
      onAdded?.();
    } catch (e) {
      setError(groupError(e, "Couldn't share that set."));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Add a set</DialogTitle>
        </DialogHeader>

        <p className="font-body text-sm text-muted-foreground">
          Pick one of your own sets. Everyone in the group will be able to study it.
        </p>

        {error && <p className="mt-3 font-body text-sm text-destructive">{error}</p>}

        {loading ? (
          <div className="py-8 text-center font-mono text-xs uppercase tracking-widest text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin mx-auto mb-2" /> Loading…
          </div>
        ) : decks.length === 0 ? (
          <p className="mt-4 font-body text-sm text-muted-foreground">
            You have no other sets to share. Create one first.
          </p>
        ) : (
          <div className="mt-4 max-h-80 overflow-y-auto divide-y divide-border border border-border rounded-md">
            {decks.map((deck) => (
              <button
                key={deck.id}
                onClick={() => add(deck.id)}
                disabled={savingId === deck.id}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-secondary transition-colors disabled:opacity-50"
              >
                <span className="font-body text-sm text-foreground truncate">{deck.title}</span>
                {savingId === deck.id ? (
                  <Loader2 className="w-4 h-4 animate-spin text-muted-foreground shrink-0" />
                ) : (
                  <span className="font-mono text-[10px] uppercase tracking-widest text-primary shrink-0">Add</span>
                )}
              </button>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}