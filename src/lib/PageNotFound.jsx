import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";

export default function PageNotFound() {
  // Tell crawlers this is a real 404 once the page is on screen.
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "prerender-status-code";
    meta.content = "404";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  return (
    <div className="min-h-[calc(100dvh-4rem)] flex items-center justify-center px-6 py-16 bg-gradient-to-br from-blue-50 via-background to-indigo-50/60 dark:from-blue-950/20 dark:via-background dark:to-indigo-950/20">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="w-full max-w-md text-center"
      >
        {/* A little stack of cards with the missing one askew */}
        <div className="relative h-32 flex items-center justify-center mb-6">
          <div className="absolute w-20 h-28 rounded-md border border-blue-200 dark:border-blue-900/50 bg-card/70 -rotate-12 -translate-x-8 shadow-sm" />
          <div className="absolute w-20 h-28 rounded-md border border-blue-200 dark:border-blue-900/50 bg-card/70 rotate-12 translate-x-8 shadow-sm" />
          <div className="relative w-20 h-28 rounded-md border-2 border-dashed border-primary/40 bg-card flex items-center justify-center shadow-sm">
            <span className="font-mono text-[10px] uppercase tracking-widest text-primary/60">404</span>
          </div>
        </div>

        <h1 className="font-display font-bold text-foreground leading-[1.05] tracking-tight text-3xl md:text-4xl">
          We couldn't find that one in the deck.
        </h1>

        <p className="mt-3 font-body text-sm text-muted-foreground leading-relaxed max-w-sm mx-auto">
          The page you were looking for does not exist or has been moved.
        </p>

        <Link
          to="/"
          className="mt-8 inline-flex items-center gap-2 px-5 py-3 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest hover:opacity-90 transition-opacity rounded-md"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Home
        </Link>
      </motion.div>
    </div>
  );
}