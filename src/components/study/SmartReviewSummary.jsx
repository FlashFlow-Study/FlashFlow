import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Check } from "lucide-react";

/**
 * End-of-session summary for smart review, shared by the single-set route and
 * the cross-deck queue so both finish in the same place.
 */
export default function SmartReviewSummary({ graded = 0, good = 0, onExit, backLabel = "Back to deck" }) {
  return (
    <div className="max-w-md mx-auto text-center">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <Check className="w-9 h-9 text-positive mx-auto mb-4" />
        <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Session complete</p>
        {graded > 0 ? (
          <>
            <p className="mt-2 font-display text-4xl text-foreground">
              {graded} {graded === 1 ? "card" : "cards"} reviewed
            </p>
            <p className="mt-2 font-body text-sm text-muted-foreground">
              {good} of {graded} felt good or easy.
            </p>
          </>
        ) : (
          <p className="mt-2 font-body text-sm text-muted-foreground">Nothing was due in this session.</p>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/progress"
            className="px-5 py-3 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest rounded-md hover:opacity-90 transition-opacity"
          >
            See progress
          </Link>
          {onExit && (
            <button
              onClick={onExit}
              className="px-5 py-3 border border-border font-mono text-xs uppercase tracking-widest rounded-md hover:border-primary transition-colors"
            >
              {backLabel}
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}