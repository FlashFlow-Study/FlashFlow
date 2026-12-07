import React, { useEffect, useState } from "react";
import { Pin, PinOff, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { toast } from "@/components/ui/use-toast";

export const MAX_PINNED_DECKS = 3;

/** Pin (or unpin) one of your own decks on your profile. Max three. */
export default function PinDeckButton({ deck }) {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    base44.entities.Profile.filter({ user_id: user.id })
      .then((recs) => setProfile(recs[0] || null))
      .catch(() => {});
  }, [user?.id]);

  if (!user || !deck) return null;

  const pinnedIds = profile?.pinned_deck_ids || [];
  const isPinned = pinnedIds.includes(deck.id);

  const toggle = async () => {
    setBusy(true);
    try {
      let record = profile;
      if (!record) {
        record = await base44.entities.Profile.create({
          user_id: user.id,
          full_name: user.display_name || user.full_name || "",
          display_name: user.display_name || user.full_name || "",
          is_teacher: !!user.is_teacher,
        });
        setProfile(record);
      }
      const current = record.pinned_deck_ids || [];
      if (!isPinned && current.length >= MAX_PINNED_DECKS) {
        toast({ description: `You can pin up to ${MAX_PINNED_DECKS} decks. Unpin one on your profile first.` });
        return;
      }
      const next = isPinned
        ? current.filter((id) => id !== deck.id)
        : [...current, deck.id];
      const saved = await base44.entities.Profile.update(record.id, { pinned_deck_ids: next });
      setProfile(saved);
      toast({ description: isPinned ? "Unpinned from your profile." : "Pinned to the top of your profile." });
    } catch {
      toast({ description: "Couldn't update your pinned decks.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      onClick={toggle}
      disabled={busy}
      title={isPinned ? "Unpin from your profile" : "Pin to your profile"}
      className="inline-flex items-center gap-1.5 h-8 px-2.5 border border-border font-mono text-[10px] uppercase tracking-widest text-foreground hover:border-primary transition-colors rounded-md disabled:opacity-50"
    >
      {busy ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      ) : isPinned ? (
        <PinOff className="w-3.5 h-3.5" />
      ) : (
        <Pin className="w-3.5 h-3.5" />
      )}
      {isPinned ? "Unpin" : "Pin"}
    </button>
  );
}