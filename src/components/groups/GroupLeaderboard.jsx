import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { groupAction, groupError, ordinal } from "@/lib/studyGroups";

const MEDALS = [
  "border-amber-300 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/20 text-amber-600 dark:text-amber-400",
  "border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900/40 text-slate-500 dark:text-slate-300",
  "border-orange-300 dark:border-orange-700 bg-orange-50 dark:bg-orange-950/20 text-orange-600 dark:text-orange-400",
];

function PodiumTile({ row, rank }) {
  const tall = rank === 1;
  return (
    <div
      className={`flex flex-col items-center justify-end border rounded-t-lg px-2 text-center ${
        tall ? "pt-5 pb-7" : "pt-3 pb-4"
      } ${MEDALS[rank - 1]} ${row?.is_me ? "ring-2 ring-primary" : ""}`}
    >
      <span
        className={`flex items-center justify-center rounded-full bg-card border border-border font-display font-bold text-foreground ${
          tall ? "w-12 h-12 text-lg" : "w-9 h-9 text-sm"
        }`}
      >
        {(row?.name || "?").charAt(0).toUpperCase()}
      </span>
      <span className={`mt-2 font-mono uppercase tracking-widest ${tall ? "text-[11px]" : "text-[10px]"} text-foreground truncate w-full`}>
        {row?.name}
      </span>
      <span className={`mt-1 font-display font-bold text-foreground ${tall ? "text-2xl" : "text-lg"}`}>
        {row?.points ?? 0}
      </span>
      <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">pts</span>
    </div>
  );
}

export default function GroupLeaderboard({ groupId }) {
  const [period, setPeriod] = useState("week");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    groupAction("leaderboard", {
      groupId,
      period,
      tz_offset_minutes: -new Date().getTimezoneOffset(),
    })
      .then((data) => {
        if (cancelled) return;
        setRows(data.rows || []);
        setError("");
      })
      .catch((e) => {
        if (!cancelled) setError(groupError(e, "Couldn't load the leaderboard."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [groupId, period]);

  const top = rows.slice(0, 3);
  const rest = rows.slice(3);
  const myRank = rows.findIndex((r) => r.is_me) + 1;
  const podium = [top[1], top[0], top[2]];

  return (
    <section className="p-5 bg-card border border-border rounded-xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl text-foreground">Leaderboard</h2>
        <div className="inline-flex border border-border rounded-md overflow-hidden">
          {[
            { value: "week", label: "Week" },
            { value: "all", label: "All time" },
          ].map((tab) => (
            <button
              key={tab.value}
              onClick={() => setPeriod(tab.value)}
              className={`px-3 py-1.5 font-mono text-[10px] uppercase tracking-widest transition-colors ${
                period === tab.value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        5 points for a correct answer, 1 for a wrong one. Points come from studying the group's sets.
      </p>

      {loading ? (
        <div className="py-10 text-center font-mono text-xs uppercase tracking-widest text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin mx-auto mb-2" /> Loading…
        </div>
      ) : error ? (
        <p className="mt-4 font-body text-sm text-destructive">{error}</p>
      ) : !rows.some((r) => r.points > 0) ? (
        <p className="mt-6 font-body text-sm text-muted-foreground">
          No points yet this week. Study any set shared with this group to get on the board.
        </p>
      ) : (
        <>
          {myRank > 0 && (
            <p className="mt-4 font-mono text-[11px] uppercase tracking-widest text-primary">
              You're {ordinal(myRank)} of {rows.length}
            </p>
          )}

          <div className="mt-4 grid grid-cols-3 items-end gap-2">
            {podium.map((row, i) => {
              const rank = row ? rows.indexOf(row) + 1 : 0;
              return row ? (
                <PodiumTile key={row.user_id} row={row} rank={rank} />
              ) : (
                <div key={`empty-${i}`} />
              );
            })}
          </div>

          {rest.length > 0 && (
            <ol className="mt-4 divide-y divide-border border-t border-border">
              {rest.map((row, i) => (
                <li
                  key={row.user_id}
                  className={`flex items-center gap-3 py-2.5 px-2 ${row.is_me ? "bg-primary/5 rounded-md" : ""}`}
                >
                  <span className="w-6 shrink-0 font-mono text-xs text-muted-foreground">{i + 4}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-body text-sm text-foreground truncate">{row.name}</span>
                    <span className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                      {row.correct}/{row.answered} correct
                    </span>
                  </span>
                  <span className="font-display text-lg font-bold text-foreground shrink-0">{row.points}</span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}