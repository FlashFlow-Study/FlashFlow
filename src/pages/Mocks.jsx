import React, { useEffect, useState } from "react";
import { Loader2, BookOpen } from "lucide-react";
import MainLink from "@/components/mocks/MainLink";
import { base44 } from "@/api/base44Client";
import MocksHero from "@/components/mocks/MocksHero";
import MockDeckSection from "@/components/mocks/MockDeckSection";
import MocksHowTo from "@/components/mocks/MocksHowTo";
import { isMockDeck, splitMockDecks } from "@/lib/mockDecks";
import { shareMessage } from "@/lib/share";

const TITLE = "GCSE & A Level Mock Revision Sets | FlashFlow";
const DESCRIPTION =
  "Free GCSE and A Level flashcard sets for mock exams, covering maths, science, English, history, geography, computer science, economics and psychology.";
const CANONICAL = "https://flashflowstudy.com/mocks";

export default function Mocks() {
  const [decks, setDecks] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);

  // Title, description and canonical (the canonical always points at the main
  // domain, even when the page is served from the mocks subdomain).
  useEffect(() => {
    document.title = TITLE;

    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "description");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", DESCRIPTION);

    let canonical = document.querySelector('link[rel="canonical"]');
    const createdCanonical = !canonical;
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    const previousHref = createdCanonical ? null : canonical.getAttribute("href");
    canonical.setAttribute("href", CANONICAL);

    return () => {
      if (previousHref) canonical.setAttribute("href", previousHref);
      else canonical.remove();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const all = await base44.entities.Deck.list("-created_date", 500);
        const mocks = (all || []).filter(isMockDeck);
        if (cancelled) return;
        setDecks(mocks);
        const c = {};
        await Promise.all(
          mocks.map(async (d) => {
            try {
              const cards = await base44.entities.Card.filter({ deck_id: d.id }, undefined, 0);
              c[d.id] = cards.length;
            } catch {
              c[d.id] = 0;
            }
          })
        );
        if (!cancelled) setCounts(c);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const { gcse, alevel } = splitMockDecks(decks);
  const firstDeck = gcse[0] || alevel[0];
  const totalCards = decks.reduce((sum, d) => sum + (counts[d.id] || 0), 0);
  const statLine = loading
    ? "Free, no sign-up to browse"
    : `${decks.length} ${decks.length === 1 ? "set" : "sets"} · ${totalCards} cards · free, no sign-up to browse`;

  return (
    <div className="pb-12">
      <MocksHero
        startHref={firstDeck ? `/deck/${firstDeck.id}` : "/discover"}
        statLine={statLine}
        onShare={() =>
          shareMessage(
            "Revising for mocks? Free GCSE and A Level flashcard sets on FlashFlow: https://flashflowstudy.com/mocks"
          )
        }
      />

      <div className="max-w-7xl mx-auto px-4 md:px-8 pt-6">
        {loading ? (
          <div className="py-20 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : decks.length === 0 ? (
          <div className="mt-6 py-16 text-center border border-dashed border-border rounded-md px-6">
            <BookOpen className="w-8 h-8 text-muted-foreground mx-auto mb-4" />
            <p className="font-display text-xl text-foreground">New mock sets are on the way</p>
            <p className="mt-2 font-body text-sm text-muted-foreground max-w-md mx-auto">
              This term's mock season sets aren't published yet. Browse the public library in the
              meantime, or check back soon.
            </p>
            <MainLink
              to="/discover"
              className="mt-5 inline-flex items-center gap-2 px-5 py-3 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest rounded-md hover:opacity-90 transition-opacity"
            >
              Browse all decks
            </MainLink>
          </div>
        ) : (
          <>
            <MockDeckSection title="GCSE" subtitle="Sets for GCSE mocks" decks={gcse} counts={counts} />
            <MockDeckSection title="A Level" subtitle="Sets for A Level mocks" decks={alevel} counts={counts} />
          </>
        )}

        <MocksHowTo />
      </div>
    </div>
  );
}