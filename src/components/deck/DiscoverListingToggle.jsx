import React from "react";
import { Link } from "react-router-dom";
import { Compass, Loader2 } from "lucide-react";
import { Switch } from "@/components/ui/switch";

/**
 * The Discover listing control, kept separate from the Public/Unlisted/Private
 * picker so the two read as different things: publishing is open to everyone,
 * listing in the Discover directory needs a verified creator.
 */
export default function DiscoverListingToggle({ listed, isPublic, verified, busy, onToggle }) {
  const lockedByVerification = !verified && !listed;
  const disabled = busy || !isPublic || lockedByVerification;

  const note = !isPublic
    ? "Only public sets can be listed."
    : listed
      ? "Listed in Discover, where anyone can find it."
      : "Puts this set in the Discover directory.";

  return (
    <div>
      <div className="flex items-center gap-2 min-h-8">
        <Compass className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
        <span className="font-mono text-[10px] uppercase tracking-widest text-foreground">
          List on Discover
        </span>
        {busy ? (
          <Loader2 className="w-4 h-4 animate-spin text-muted-foreground ml-auto shrink-0" />
        ) : (
          <Switch
            checked={listed}
            disabled={disabled}
            onCheckedChange={onToggle}
            aria-label="List this set on Discover"
            className="ml-auto"
          />
        )}
      </div>
      <p className="font-body text-[11px] leading-snug text-muted-foreground">
        {lockedByVerification ? (
          <>
            Listing needs verification — your public link still works.{" "}
            <Link to="/verify" className="text-primary hover:underline">
              Get verified
            </Link>
          </>
        ) : (
          note
        )}
      </p>
    </div>
  );
}