import React from "react";
import { motion } from "framer-motion";
import { Layers, Share2 } from "lucide-react";
import MainLink from "@/components/mocks/MainLink";
import { shareMessage } from "@/lib/share";

export default function MockDeckCard({ deck, cardCount, subjects = [], index = 0 }) {
  const share = () =>
    shareMessage(`Revising ${deck.title} on FlashFlow: https://flashflowstudy.com/deck/${deck.id}`);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: index * 0.05, ease: "easeOut" }}
      className="h-full"
    >
      <div className="h-full flex flex-col bg-card border border-blue-100 dark:border-blue-900/40 rounded-xl p-6 transition-all hover:border-primary hover:shadow-md hover:shadow-blue-100 dark:hover:shadow-blue-950/30">
        <MainLink to={`/deck/${deck.id}`} className="flex-1 block group">
          <h3 className="font-display text-xl leading-tight text-foreground tracking-tight group-hover:text-primary transition-colors">
            {deck.title}
          </h3>
          <p className="mt-3 font-body text-sm text-muted-foreground line-clamp-2">
            {deck.description || "No description"}
          </p>
        </MainLink>

        {subjects.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {subjects.map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 border border-border font-mono text-[10px] uppercase tracking-widest text-muted-foreground rounded"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        <div className="mt-5 pt-4 border-t border-blue-100 dark:border-blue-900/40 flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-mono text-muted-foreground">
            <Layers className="w-3.5 h-3.5" />
            {cardCount ?? "—"} cards
          </span>
          <button
            type="button"
            onClick={share}
            className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" /> Share
          </button>
        </div>
      </div>
    </motion.div>
  );
}