import React from "react";
import MockDeckCard from "@/components/mocks/MockDeckCard";
import { subjectTags } from "@/lib/mockDecks";

export default function MockDeckSection({ title, subtitle, decks, counts }) {
  if (decks.length === 0) return null;
  return (
    <section className="mt-10">
      <div className="mb-5">
        <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground">{title}</h2>
        <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mt-1">
          {subtitle} · {decks.length} {decks.length === 1 ? "set" : "sets"}
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {decks.map((deck, i) => (
          <MockDeckCard
            key={deck.id}
            deck={deck}
            index={i}
            cardCount={counts[deck.id]}
            subjects={subjectTags(deck)}
          />
        ))}
      </div>
    </section>
  );
}