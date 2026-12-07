import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";

/** 403 screen shown when a signed-in user opens a page they can't access. */
export default function Forbidden() {
  return (
    <div className="min-h-[calc(100dvh-4rem)] flex items-center justify-center px-6 py-16">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="w-full max-w-md text-center"
      >
        {/* A taped-off door with a 403 plaque above it */}
        <div className="mx-auto w-40">
          <div className="mx-auto mb-3 w-24 border border-blue-200 dark:border-blue-900/50 bg-card px-3 py-1.5 rounded-sm shadow-sm">
            <span className="font-mono text-xs uppercase tracking-[0.3em] text-primary">403</span>
          </div>

          <div className="relative h-44 rounded-t-md border-2 border-border bg-secondary overflow-hidden shadow-inner">
            <div className="absolute inset-3 border border-border/70 rounded-sm" />
            <div className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/70" />

            {["-rotate-[20deg] top-1/3", "rotate-[18deg] top-2/3"].map((pos) => (
              <div
                key={pos}
                className={`absolute left-1/2 ${pos} -translate-x-1/2 -translate-y-1/2 w-[170%] h-5 shadow-sm`}
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(45deg, hsl(var(--primary)) 0 8px, hsl(var(--card)) 8px 16px)",
                }}
              />
            ))}
          </div>

          <div className="h-1.5 bg-border/70 rounded-b-sm" />
        </div>

        <h1 className="mt-8 font-display font-bold text-foreground leading-[1.05] tracking-tight text-3xl md:text-4xl">
          Wait a minute!
        </h1>

        <p className="mt-3 font-body text-sm text-muted-foreground leading-relaxed max-w-sm mx-auto">
          You don't have permission to access this page.
        </p>

        <Link
          to="/"
          className="mt-8 inline-flex items-center gap-2 px-5 py-3 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest hover:opacity-90 transition-opacity rounded-md"
        >
          <ArrowLeft className="w-4 h-4" /> Go back home
        </Link>
      </motion.div>
    </div>
  );
}