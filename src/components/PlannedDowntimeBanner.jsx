import React from "react";
import { Link } from "react-router-dom";
import { Wrench } from "lucide-react";

/**
 * Site-wide notice for planned downtime, driven by the MaintenanceMode record
 * an admin edits. It shows from now until the end time (or until an admin
 * switches it off), and reads "in progress" once the start time has passed.
 */
function parseDate(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function dayAndTime(d) {
  return d.toLocaleString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function timeOnly(d) {
  return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

function windowText(start, end) {
  if (start && end && start.toDateString() === end.toDateString()) {
    return `${dayAndTime(start)}–${timeOnly(end)}`;
  }
  if (start && end) return `${dayAndTime(start)} – ${dayAndTime(end)}`;
  if (start) return `from ${dayAndTime(start)}`;
  if (end) return `until ${dayAndTime(end)}`;
  return "";
}

export default function PlannedDowntimeBanner({ record }) {
  if (!record?.banner_enabled) return null;

  const now = new Date();
  const start = parseDate(record.banner_starts_at);
  const end = parseDate(record.banner_ends_at);
  // Once the window is over the banner clears itself, even if the toggle is on.
  if (end && now > end) return null;

  const inProgress = start ? now >= start : false;
  const when = windowText(start, end);

  return (
    <div className="border-b border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200">
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-2 flex items-start gap-2.5">
        <Wrench className="w-4 h-4 shrink-0 mt-0.5" />
        <p className="font-body text-xs leading-relaxed">
          <span className="font-mono text-[10px] uppercase tracking-widest mr-2">
            {inProgress ? "Maintenance in progress" : "Planned maintenance"}
          </span>
          {record.banner_message ||
            (inProgress
              ? "Some parts of FlashFlow may be unavailable right now."
              : "FlashFlow will be briefly unavailable for scheduled work.")}
          {when && <span className="opacity-80"> · {when}</span>}
          <Link
            to="/status"
            className="ml-2 underline underline-offset-2 hover:opacity-80 whitespace-nowrap"
          >
            Status
          </Link>
        </p>
      </div>
    </div>
  );
}