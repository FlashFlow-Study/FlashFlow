import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Globe, Lock, Layers, User, School, Link2, Star, MoreHorizontal, Copy, Loader2 } from "lucide-react";
import UserBadges from "@/components/UserBadges";
import FavouriteButton from "@/components/FavouriteButton";
import { deckVisibility } from "@/lib/deckVisibility";
import { deckOwnerId, isDeckOwner } from "@/lib/deckOwnership";
import { useAuth } from "@/lib/AuthContext";
import { useDueCounts } from "@/hooks/useDueCounts";
import { copyDeckToMine, CLASS_COPY_BLOCKED } from "@/lib/copyDeck";
import { toast } from "@/components/ui/use-toast";
import { ToastAction } from "@/components/ui/toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function relativeDate(iso) {
  if (!iso) return null;
  const diff = Date.now() - new Date(iso).getTime();
  const day = 86400000;
  if (diff < day) return "today";
  if (diff < 2 * day) return "yesterday";
  const d = Math.floor(diff / day);
  if (d < 7) return `${d}d ago`;
  if (d < 30) return `${Math.floor(d / 7)}w ago`;
  return `${Math.floor(d / 30)}mo ago`;
}

export default function DeckCard({ deck, index = 0, cardCount, lastStudied, compact, creatorName, badges, favourited, onToggle, rating }) {
  const navigate = useNavigate();
  const { user, ban } = useAuth();
  const dueCounts = useDueCounts(user);
  const [copying, setCopying] = useState(false);
  const vis = deckVisibility(deck);
  const studied = relativeDate(lastStudied);
  const due = dueCounts[deck.id] || 0;
  const canCopy = !!user && !ban && !isDeckOwner(deck, user);

  const copyDeck = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (copying) return;
    setCopying(true);
    try {
      const res = await copyDeckToMine(deck, user);
      toast({
        title: "Copied. It's in My Decks.",
        description: res.partial
          ? `${res.copied} of ${res.total} cards were copied.`
          : undefined,
        action: (
          <ToastAction altText="Open the copied deck" onClick={() => navigate(`/deck/${res.deck.id}`)}>
            Open
          </ToastAction>
        ),
      });
    } catch (e) {
      toast({
        description:
          e?.message === CLASS_COPY_BLOCKED ? CLASS_COPY_BLOCKED : "Couldn't copy this set. Try again.",
        variant: "destructive",
      });
    } finally {
      setCopying(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: index * 0.06, ease: "easeOut" }}
      whileHover={{ scale: 1.01 }}
    >
      <div className="relative h-full">
        <Link
          to={`/deck/${deck.id}`}
          className={`group block h-full bg-card border border-blue-100 dark:border-blue-900/40 transition-all hover:border-primary hover:shadow-md hover:shadow-blue-100 dark:hover:shadow-blue-950/30 rounded-xl ${
            compact ? "p-4" : "p-6"
          }`}
        >
          <div className={`flex items-start justify-between gap-3 ${canCopy ? "pr-8" : ""}`}>
            <h3 className={`font-display leading-tight text-foreground tracking-tight ${compact ? "text-xl" : "text-2xl"}`}>
              {deck.title}
            </h3>
            <span
              className={`shrink-0 inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-widest px-2 py-1 border ${
                deck.classroom_id
                  ? "border-indigo-300 text-indigo-600 dark:border-indigo-700 dark:text-indigo-400"
                  : vis === "public"
                  ? "border-primary/30 text-primary"
                  : vis === "unlisted"
                  ? "border-amber-300 text-amber-600 dark:border-amber-700 dark:text-amber-400"
                  : "border-border text-muted-foreground"
              }`}
            >
              {deck.classroom_id ? <School className="w-3 h-3" /> : vis === "public" ? <Globe className="w-3 h-3" /> : vis === "unlisted" ? <Link2 className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
              {deck.classroom_id ? "Class" : vis === "public" ? "Public" : vis === "unlisted" ? "Unlisted" : "Private"}
            </span>
          </div>
          {deck.description ? (
            <p className="mt-3 text-sm font-body text-muted-foreground line-clamp-2">
              {deck.description}
            </p>
          ) : (
            <p className="mt-3 text-sm font-body text-muted-foreground italic">No description</p>
          )}
          <div className={`mt-5 flex items-center justify-between border-t border-blue-100 dark:border-blue-900/40 pt-4 ${compact ? "mt-3 pt-3" : ""}`}>
            <div className="flex items-center gap-3 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-xs font-mono text-muted-foreground">
                <Layers className="w-3.5 h-3.5" />
                {cardCount ?? "—"} cards
              </span>
              {rating?.count > 0 && (
                <span className="inline-flex items-center gap-1 text-xs font-mono text-muted-foreground">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  {rating.avg.toFixed(1)}
                </span>
              )}
              {due > 0 && (
                <span className="inline-flex items-center text-[10px] font-mono uppercase tracking-widest px-1.5 py-0.5 border border-amber-300 dark:border-amber-700 text-amber-600 dark:text-amber-400 rounded">
                  {due} due
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              {studied && (
                <span className="text-[10px] font-mono uppercase tracking-widest text-primary/80">
                  Studied {studied}
                </span>
              )}
              <FavouriteButton favourited={favourited} onToggle={onToggle} />
            </div>
          </div>
          {(creatorName || badges?.verified || badges?.admin) && (
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                navigate(`/creator/${deckOwnerId(deck)}`);
              }}
              className={`flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground hover:text-primary transition-colors ${compact ? "mt-2" : "mt-3"}`}
            >
              <User className="w-3 h-3 text-blue-500" />
              {creatorName ? `by ${creatorName}` : "Verified creator"}
              {badges ? <UserBadges verified={badges.verified} admin={badges.admin} className="ml-1" size="h-3.5 w-3.5" /> : null}
            </button>
          )}
        </Link>

        {canCopy && (
          <div className="absolute right-3 top-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  aria-label="More actions"
                  title="More actions"
                  className="p-1.5 rounded-md bg-card border border-border text-muted-foreground hover:text-primary hover:border-primary transition-colors"
                >
                  {copying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <MoreHorizontal className="w-3.5 h-3.5" />}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={copyDeck}>
                  <Copy className="w-3.5 h-3.5 mr-2" /> Copy to my decks
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>
    </motion.div>
  );
}