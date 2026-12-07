import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Pencil, Trash2, Loader2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import ExportMenu from "@/components/ExportMenu";
import PinDeckButton from "@/components/deck/PinDeckButton";
import VisibilityPicker from "@/components/VisibilityPicker";
import DiscoverListingToggle from "@/components/deck/DiscoverListingToggle";
import { CLASS_DECK_PRIVATE_NOTE } from "@/lib/deckVisibility";

const VIS_COPY = {
  public: "Public — anyone with the link can study it, and it shows on your profile.",
  unlisted: "Unlisted — only people with the link can study it.",
  private: "Private — only you can see it.",
};

/**
 * The owner's settings for a set, as one compact strip: a single toolbar row
 * (export, edit, pin, delete), then visibility and Discover listing. Behaviour
 * lives in DeckDetail; this is layout only.
 */
export default function DeckSettingsPanel({
  deck,
  cards,
  starredIds,
  visibility,
  onVisibilityChange,
  discoverBusy,
  onDiscoverToggle,
  verified,
  moderating,
  onDelete,
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <div className="border-y border-border py-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <ExportMenu deck={deck} cards={cards} starredIds={starredIds} />
        <Link
          to={`/edit/${deck.id}`}
          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md bg-primary text-primary-foreground font-mono text-[10px] uppercase tracking-widest hover:opacity-90 transition-opacity"
        >
          <Pencil className="w-3.5 h-3.5" /> Edit
        </Link>
        <PinDeckButton deck={deck} />

        <div className="ml-auto flex items-center gap-2">
          {moderating && (
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Scanning…
            </span>
          )}
          <button
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 h-8 px-2 rounded-md font-mono text-[10px] uppercase tracking-widest text-destructive hover:bg-destructive/10 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
        </div>
      </div>

      {deck.classroom_id ? (
        <p className="mt-2 font-body text-[11px] leading-snug text-muted-foreground">
          {CLASS_DECK_PRIVATE_NOTE}
        </p>
      ) : (
        <>
          <div className="mt-3 space-y-2">
            <VisibilityPicker compact value={visibility} onChange={onVisibilityChange} />
            <p className="font-body text-[11px] leading-snug text-muted-foreground">
              {VIS_COPY[visibility]}
            </p>
          </div>
          <div className="mt-2 border-t border-border pt-2">
            <DiscoverListingToggle
              listed={!!deck.discover_listed}
              isPublic={visibility === "public"}
              verified={verified}
              busy={discoverBusy}
              onToggle={onDiscoverToggle}
            />
          </div>
        </>
      )}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this set?</AlertDialogTitle>
            <AlertDialogDescription>
              “{deck.title}” and all its cards will be removed for good. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={onDelete}
              className="bg-destructive text-destructive-foreground hover:opacity-90"
            >
              Delete set
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}