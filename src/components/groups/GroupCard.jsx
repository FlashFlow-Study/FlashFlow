import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Users, Layers, CalendarClock } from "lucide-react";
import { relativeWhen } from "@/lib/studyGroups";

export default function GroupCard({ group, index = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.05 }}
    >
      <Link
        to={`/group/${group.id}`}
        className="block h-full p-5 bg-card border border-blue-100 dark:border-blue-900/40 hover:border-primary hover:shadow-md hover:shadow-blue-100 dark:hover:shadow-blue-950/30 transition-all rounded-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-xl text-foreground leading-tight">{group.name}</h3>
          {group.subject && (
            <span className="shrink-0 text-[10px] font-mono uppercase tracking-widest px-2 py-1 border border-primary/30 text-primary rounded">
              {group.subject}
            </span>
          )}
        </div>

        {group.description && (
          <p className="mt-2 font-body text-sm text-muted-foreground line-clamp-2">{group.description}</p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-blue-100 dark:border-blue-900/40 pt-3 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Users className="w-3 h-3" /> {group.member_count} {group.member_count === 1 ? "member" : "members"}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Layers className="w-3 h-3" /> {group.deck_count} {group.deck_count === 1 ? "set" : "sets"}
          </span>
        </div>

        {group.next_session ? (
          <p className="mt-2 inline-flex items-center gap-1.5 font-mono text-[11px] text-primary">
            <CalendarClock className="w-3.5 h-3.5" />
            {group.next_session.deck_title || "Study session"} · {relativeWhen(group.next_session.starts_at)}
          </p>
        ) : (
          <p className="mt-2 font-mono text-[11px] text-muted-foreground">No session scheduled</p>
        )}
      </Link>
    </motion.div>
  );
}