import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LogIn, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useSeo } from "@/lib/useSeo";
import { decodeImportPayload, MAX_IMPORT_CARDS, blankCardCount } from "@/lib/importPayload";
import { saveImportedDeck } from "@/lib/saveImportedDeck";
import ImportSourcePanel from "@/components/import/ImportSourcePanel";
import ImportPreview from "@/components/import/ImportPreview";
import { toast } from "@/components/ui/use-toast";

const PENDING_KEY = "ff.import.payload";

/**
 * Set import: a NoteMaster hand-off (gzip+base64 JSON in the URL fragment), a
 * pasted CSV/TSV/JSON block, or a .csv/.json file. Signed in only, but the page
 * itself renders the sign-in prompt so a payload is never lost on the way in.
 */
export default function ImportSet() {
  const { user, isLoadingAuth } = useAuth();
  const navigate = useNavigate();
  const [cards, setCards] = useState([]);
  const [title, setTitle] = useState("");
  const [folders, setFolders] = useState([]);
  const [folderId, setFolderId] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [source, setSource] = useState("link");
  const [linkState, setLinkState] = useState("empty");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useSeo(
    "Import a set — FlashFlow",
    "Bring a flashcard set into FlashFlow from a link, a pasted block, or a CSV or JSON file."
  );

  // Reachable by link only — keep it out of search results.
  useEffect(() => {
    const tag = document.createElement("meta");
    tag.setAttribute("name", "robots");
    tag.setAttribute("content", "noindex");
    document.head.appendChild(tag);
    return () => tag.remove();
  }, []);

  function applyParsed(parsed) {
    setError("");
    if (parsed.cards.length > MAX_IMPORT_CARDS) {
      setCards([]);
      setError(`This set has ${parsed.cards.length} cards. The limit is ${MAX_IMPORT_CARDS}.`);
      return;
    }
    if (!parsed.cards.length) {
      setCards([]);
      setError("No cards were found in that set.");
      return;
    }
    setCards(parsed.cards);
    if (parsed.title) setTitle(parsed.title);
  }

  // Read a set sent in the URL fragment and keep it for this browser session, so
  // signing in never loses it.
  useEffect(() => {
    let raw = "";
    try {
      raw = sessionStorage.getItem(PENDING_KEY) || "";
    } catch {
      /* storage unavailable */
    }
    const hash = window.location.hash || "";
    if (hash.length > 1) {
      raw = hash.slice(1);
      try {
        sessionStorage.setItem(PENDING_KEY, raw);
      } catch {
        /* storage unavailable */
      }
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    if (!raw) return;
    setLinkState("loading");
    decodeImportPayload(raw)
      .then((parsed) => {
        applyParsed(parsed);
        setLinkState("ready");
      })
      .catch(() => setLinkState("error"));
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    base44.entities.Folder
      .filter({}, "-created_date", 100)
      .then((list) => setFolders(list))
      .catch(() => setFolders([]));
  }, [user?.id]);

  const save = async () => {
    setError("");
    if (!title.trim()) {
      setError("Give the set a title.");
      return;
    }
    if (!cards.length) {
      setError("There are no cards to import yet.");
      return;
    }
    if (cards.length > MAX_IMPORT_CARDS) {
      setError(`This set has ${cards.length} cards. The limit is ${MAX_IMPORT_CARDS}.`);
      return;
    }
    const blanks = blankCardCount(cards);
    if (blanks > 0) {
      setError(
        `${blanks} ${blanks === 1 ? "card is" : "cards are"} missing a front or a back. Fix the set and import it again.`
      );
      return;
    }
    setSaving(true);
    try {
      const { deck, flagged } = await saveImportedDeck({
        user,
        title: title.trim(),
        cards,
        folderId,
        isPublic,
      });
      try {
        sessionStorage.removeItem(PENDING_KEY);
      } catch {
        /* storage unavailable */
      }
      if (flagged) {
        toast({
          description: `Saved as private: ${flagged.category} content detected.`,
          variant: "destructive",
        });
      }
      navigate(`/deck/${deck.id}`);
    } catch (e) {
      setError(e?.response?.data?.error || "Couldn't save this set. Try again.");
    } finally {
      setSaving(false);
    }
  };

  if (isLoadingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center gap-2 font-mono text-xs uppercase tracking-widest text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading…
      </div>
    );
  }

  if (!user) {
    const hasSet = linkState !== "empty";
    return (
      <div className="min-h-screen bg-background">
        <div className="max-w-xl mx-auto px-6 py-16">
          <h1 className="font-display text-4xl text-foreground tracking-tight">Import a set</h1>
          <p className="mt-3 font-body text-sm text-muted-foreground">
            {hasSet
              ? "Sign in to add this set to your decks. Your cards are kept for this browser, so nothing is lost."
              : "Sign in to import a set into your decks."}
          </p>
          <Link
            to="/login?returnTo=/import"
            className="mt-6 inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest hover:opacity-90 transition-opacity rounded-md"
          >
            <LogIn className="w-4 h-4" /> Sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-2xl mx-auto px-6 py-12">
        <Link to="/" className="font-mono text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground">
          ← Home
        </Link>
        <h1 className="font-display text-4xl text-foreground mt-6 tracking-tight">Import a set</h1>
        <p className="mt-2 font-body text-sm text-muted-foreground">
          Open an import link from NoteMaster, or bring your own CSV, TSV or JSON.
        </p>

        <div className="mt-8">
          <ImportSourcePanel
            source={source}
            setSource={setSource}
            linkState={linkState}
            cardCount={cards.length}
            onParsed={applyParsed}
            onError={setError}
          />
        </div>

        <ImportPreview
          cards={cards}
          title={title}
          setTitle={setTitle}
          folders={folders}
          folderId={folderId}
          setFolderId={setFolderId}
          isPublic={isPublic}
          setIsPublic={setIsPublic}
          onSave={save}
          saving={saving}
          error={error}
        />
      </div>
    </div>
  );
}