import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Zap, ArrowRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSeo } from "@/lib/useSeo";
import BetaBadge from "@/components/BetaBadge";
import LiveDeckPicker from "@/components/live/LiveDeckPicker";

const MODES = [
  { id: "race", label: "Race", desc: "Everyone races the same card against a 15-second clock (30 for longer questions). Faster correct answers score more." },
  { id: "team", label: "Team", desc: "Players auto-split into balanced teams. Each member works through the deck; first team to finish wins." }
];

const ANSWER_MODES = [
  { id: "typed", label: "Type the answer", desc: "Players type it in; close wording and typos still count." },
  { id: "choice", label: "Multiple choice", desc: "Each card shows up to four options, built from the deck's own answers." }
];

export default function LiveCreate() {
  useSeo("Host a live game — FlashFlow", "Create a live FlashFlow study game and project it for your class.");
  const navigate = useNavigate();
  const [selected, setSelected] = useState(null);
  const [mode, setMode] = useState("race");
  const [answerMode, setAnswerMode] = useState("typed");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const create = async () => {
    setError("");
    if (!selected) { setError("Pick a deck to host."); return; }
    setBusy(true);
    try {
      const res = await base44.functions.invoke("createLiveGame", { deck_id: selected.id, mode, answer_mode: answerMode });
      navigate(`/live/host/${res.data.game_id}`);
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || "Could not create the game.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-6 py-12">
      <span className="font-mono text-[10px] uppercase tracking-widest text-primary">FlashFlow Live <BetaBadge className="ml-1 align-middle" /></span>
      <h1 className="font-display text-4xl text-foreground mt-2 tracking-tight">Host a live game</h1>
      <p className="mt-3 font-body text-sm text-muted-foreground max-w-lg">
        Pick a deck and a mode, then project the lobby and share the join code.
      </p>

      <LiveDeckPicker selectedDeck={selected} onSelect={setSelected} />

      <div className="mt-8">
        <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-3">Choose a mode</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              className={`text-left p-4 border rounded-md transition-colors ${
                mode === m.id ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary"
              }`}
            >
              <p className="font-display text-lg text-foreground inline-flex items-center gap-2">{m.label} <BetaBadge /></p>
              <p className="mt-1 font-body text-xs text-muted-foreground">{m.desc}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8">
        <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-3">How players answer</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {ANSWER_MODES.map((a) => (
            <button
              key={a.id}
              onClick={() => setAnswerMode(a.id)}
              className={`text-left p-4 border rounded-md transition-colors ${
                answerMode === a.id ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary"
              }`}
            >
              <p className="font-display text-lg text-foreground">{a.label}</p>
              <p className="mt-1 font-body text-xs text-muted-foreground">{a.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {error && <p className="mt-6 font-body text-sm text-destructive">{error}</p>}

      <button
        onClick={create}
        disabled={busy}
        className="mt-8 inline-flex items-center gap-2 px-5 py-3 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest hover:opacity-90 transition-opacity rounded-md disabled:opacity-60"
      >
        <Zap className="w-4 h-4" /> {busy ? "Creating…" : "Create game"} <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
}