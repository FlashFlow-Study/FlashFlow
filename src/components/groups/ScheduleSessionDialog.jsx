import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GROUP_MODES, groupAction, groupError } from "@/lib/studyGroups";

const fieldClass =
  "w-full mt-1.5 px-3 py-2.5 bg-background border border-border font-body text-sm focus:outline-none focus:border-primary rounded-md";

function todayLocal() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function ScheduleSessionDialog({ open, onOpenChange, groupId, decks, onScheduled }) {
  const [deckId, setDeckId] = useState("");
  const [mode, setMode] = useState("flashcards");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setError("");
    const chosenDeck = deckId || decks[0]?.id;
    if (!chosenDeck) {
      setError("Pick a set to study.");
      return;
    }
    if (!date || !time) {
      setError("Pick a date and time.");
      return;
    }
    const startsAt = new Date(`${date}T${time}`);
    if (Number.isNaN(startsAt.getTime())) {
      setError("That date and time doesn't look right.");
      return;
    }
    if (startsAt.getTime() <= Date.now()) {
      setError("Pick a date and time in the future.");
      return;
    }
    setSaving(true);
    try {
      await groupAction("schedule", {
        groupId,
        deckId: chosenDeck,
        mode,
        starts_at: startsAt.toISOString(),
      });
      setDeckId("");
      setMode("flashcards");
      setDate("");
      setTime("");
      onScheduled?.();
      onOpenChange(false);
    } catch (e) {
      setError(groupError(e, "Couldn't schedule that session."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Schedule a session</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Set</label>
            <select value={deckId} onChange={(e) => setDeckId(e.target.value)} className={fieldClass}>
              <option value="">Choose a set…</option>
              {decks.map((deck) => (
                <option key={deck.id} value={deck.id}>
                  {deck.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Mode</label>
            <select value={mode} onChange={(e) => setMode(e.target.value)} className={fieldClass}>
              {GROUP_MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Date</label>
              <input type="date" min={todayLocal()} value={date} onChange={(e) => setDate(e.target.value)} className={fieldClass} />
            </div>
            <div>
              <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Time</label>
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={fieldClass} />
            </div>
          </div>

          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Shown in your local time. Members see it on the group page.
          </p>

          {error && <p className="font-body text-sm text-destructive">{error}</p>}

          <div className="flex gap-3">
            <button
              onClick={submit}
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-3 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest disabled:opacity-40 hover:opacity-90 transition-opacity rounded-md"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {saving ? "Saving…" : "Schedule"}
            </button>
            <button
              onClick={() => onOpenChange(false)}
              className="px-5 py-3 border border-border font-mono text-xs uppercase tracking-widest hover:border-primary transition-colors rounded-md"
            >
              Cancel
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}