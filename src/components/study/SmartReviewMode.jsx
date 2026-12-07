import React, { useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { playSound } from "@/lib/sounds";
import CardImage from "./CardImage";
import SmartReviewSummary from "./SmartReviewSummary";

const RATINGS = [
  { key: "again", label: "Again", hint: "10 min", cls: "border-destructive/40 text-destructive hover:border-destructive" },
  { key: "hard", label: "Hard", hint: "Sooner", cls: "border-amber-300 text-amber-600 hover:border-amber-500 dark:border-amber-700 dark:text-amber-400" },
  { key: "good", label: "Good", hint: "On track", cls: "border-primary/40 text-primary hover:border-primary" },
  { key: "easy", label: "Easy", hint: "Later", cls: "border-positive/40 text-positive hover:border-positive" },
];

/**
 * Grades one due card at a time. The queue is { card, review } items built by
 * lib/srsQueue — the parent owns saving, this only reports each grade.
 */
export default function SmartReviewMode({ queue, onGrade, onExit, onComplete, backLabel = "Back to deck", isTwoLanguages, sourceLang, targetLang }) {
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [finished, setFinished] = useState(false);
  const [done, setDone] = useState({ graded: 0, good: 0 });
  // A ref is checked synchronously, so a double tap can't slip past the saving
  // state and save the same card twice; gradedRef keeps each card to one grade
  // per session.
  const busyRef = useRef(false);
  const gradedRef = useRef(new Set());

  const item = queue[index];
  if (finished || !item) {
    return (
      <SmartReviewSummary graded={done.graded} good={done.good} onExit={onExit} backLabel={backLabel} />
    );
  }

  const card = item.card;
  const prompt = card.front;
  const answer = card.back;

  const grade = async (rating) => {
    if (busyRef.current || finished || gradedRef.current.has(card.id)) return;
    busyRef.current = true;
    setSaving(true);
    playSound(rating === "again" ? "question-wrong" : "question-right");
    try {
      await onGrade(item, rating);
      gradedRef.current.add(card.id);
      const next = {
        graded: done.graded + 1,
        good: done.good + (rating === "good" || rating === "easy" ? 1 : 0),
      };
      setDone(next);
      setRevealed(false);
      if (index + 1 >= queue.length) {
        // Last card: close the session instead of leaving it gradeable.
        setFinished(true);
        onComplete?.({ cards_studied: next.graded, score: next.good });
      } else {
        setIndex(index + 1);
      }
    } finally {
      busyRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <button onClick={onExit} className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground hover:text-foreground">
          ← Exit
        </button>
        <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          {index + 1} / {queue.length} due
        </span>
      </div>

      <motion.div
        key={card.id}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="border border-border bg-card rounded-xl p-8 min-h-[18rem] flex flex-col justify-center text-center"
      >
        <CardImage url={card.term_image_url} side="term" />
        <p className="font-display text-3xl text-foreground leading-snug break-words">{prompt}</p>
        {isTwoLanguages && <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{sourceLang}</p>}
        {revealed && (
          <div className="mt-6 pt-6 border-t border-border">
            <CardImage url={card.definition_image_url} side="definition" />
            <p className="font-body text-lg text-foreground break-words">{answer}</p>
            {isTwoLanguages && <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{targetLang}</p>}
          </div>
        )}
      </motion.div>

      {revealed ? (
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {RATINGS.map((r) => (
            <button
              key={r.key}
              onClick={() => grade(r.key)}
              disabled={saving}
              className={`px-3 py-3 border bg-card font-mono text-[11px] uppercase tracking-widest transition-colors rounded-md disabled:opacity-50 ${r.cls}`}
            >
              {r.label}
              <span className="block mt-1 text-[9px] tracking-normal opacity-70 normal-case">{r.hint}</span>
            </button>
          ))}
        </div>
      ) : (
        <button
          onClick={() => setRevealed(true)}
          className="mt-5 w-full px-6 py-3.5 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest hover:opacity-90 transition-opacity rounded-md inline-flex items-center justify-center gap-2"
        >
          Show answer <ArrowRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}