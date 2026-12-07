import React, { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Layers, Globe, Lock, Play, User, Star, School, Link2, Share2, Loader2, GraduationCap, Copy, CalendarClock } from "lucide-react";
import { base44 } from "@/api/base44Client";
import BetaBadge from "@/components/BetaBadge";
import ExportMenu from "@/components/ExportMenu";
import StarToggle from "@/components/StarToggle";
import { useAuth } from "@/lib/AuthContext";
import { useCreators } from "@/hooks/useCreators";
import { addRecentDeck } from "@/lib/recentDecks";
import SpeakButton from "@/components/SpeakButton";
import FavouriteButton from "@/components/FavouriteButton";
import { resolveDeckLanguages } from "@/lib/deckLanguages";
import { syncDeckCardsVisibility } from "@/lib/syncCardVisibility";
import { toast } from "@/components/ui/use-toast";
import { deckVisibility } from "@/lib/deckVisibility";
import DeckSettingsPanel from "@/components/deck/DeckSettingsPanel";
import DeckRating from "@/components/DeckRating";
import UserBadges from "@/components/UserBadges";
import { isDeckOwner, deckOwnerId } from "@/lib/deckOwnership";
import { useDueCounts } from "@/hooks/useDueCounts";
import { copyDeckToMine, CLASS_COPY_BLOCKED } from "@/lib/copyDeck";
import { ToastAction } from "@/components/ui/toast";
import { loadAll } from "@/lib/query";
import LoadError from "@/components/LoadError";
import { Switch } from "@/components/ui/switch";
import { loadExcludedDeckIds, setDeckIncluded } from "@/lib/reviewSettings";
import { invalidateDueCounts } from "@/lib/srsQueue";
import { useVerifiedCreator } from "@/hooks/useVerifiedCreator";
import { isFeatureOpen } from "@/lib/featureFlags";

export default function DeckDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, ban } = useAuth();
  const { verified } = useVerifiedCreator(user);
  const dueCounts = useDueCounts(user);
  const [copying, setCopying] = useState(false);
  const [deck, setDeck] = useState(null);
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [cardsFailed, setCardsFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [flippedIndex, setFlippedIndex] = useState(null);
  const [starredIds, setStarredIds] = useState(new Set());
  const [starredRecords, setStarredRecords] = useState({});
  const [starredOnly, setStarredOnly] = useState(false);
  const [moderating, setModerating] = useState(false);
  const [discoverBusy, setDiscoverBusy] = useState(false);
  const [favRecordId, setFavRecordId] = useState(null);
  const [favLoaded, setFavLoaded] = useState(false);
  const [examCount, setExamCount] = useState(null);
  const [includeInReview, setIncludeInReview] = useState(true);
  const { creatorName, creatorBadges } = useCreators(deck ? [deck] : []);

  // Load this deck's favourite record for the signed-in user (RLS restricts
  // reads to the owner, so only the user's own record can come back).
  useEffect(() => {
    if (!user || !id) return;
    let cancelled = false;
    setFavLoaded(false);
    base44.entities.FavouriteDeck.filter({ deck_id: id })
      .then((recs) => {
        if (cancelled) return;
        setFavRecordId(recs.length ? recs[0].id : null);
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setFavLoaded(true); });
    return () => { cancelled = true; };
  }, [id, user?.id]);

  const toggleFavourite = async () => {
    if (!user) return;
    if (favRecordId) {
      try {
        await base44.entities.FavouriteDeck.delete(favRecordId);
        setFavRecordId(null);
      } catch { /* ignore */ }
    } else {
      try {
        const rec = await base44.entities.FavouriteDeck.create({
          deck_id: id,
          deck_title: deck?.title || "",
        });
        setFavRecordId(rec.id);
      } catch { /* ignore */ }
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadError(false);
      setCardsFailed(false);
      try {
        let d;
        try {
          d = await loadAll(() => base44.entities.Deck.get(id));
        } catch (e) {
          if (cancelled) return;
          // 404 means the deck really is gone; anything else is a failed load,
          // which must offer a retry instead of claiming "not found".
          setDeck(e.status === 404 ? false : null);
          if (e.status !== 404) setLoadError(true);
          return;
        }
        if (cancelled) return;
        setDeck(d);
        addRecentDeck(id, user?.id);
        let cardsFailedNow = false;
        const [c, stars] = await Promise.all([
          loadAll(() => base44.entities.Card.filter({ deck_id: id }, "order", 100)).catch(() => {
            cardsFailedNow = true;
            return [];
          }),
          loadAll(() => base44.entities.UserCardStar.filter({ deck_id: id })).catch(() => []),
        ]);
        if (cancelled) return;
        setCards(c);
        setCardsFailed(cardsFailedNow);
        // Drop star records whose card no longer exists (cards can be
        // re-created with new ids on edit), so the count stays accurate and
        // the stars can be cleared instead of lingering as ghost stars.
        const cardIds = new Set(c.map((card) => card.id));
        const valid = stars.filter((s) => cardIds.has(s.card_id));
        const orphanIds = stars.filter((s) => !cardIds.has(s.card_id)).map((s) => s.id);
        if (orphanIds.length) {
          base44.entities.UserCardStar.deleteMany({ id: { $in: orphanIds } }).catch(() => {});
        }
        setStarredIds(new Set(valid.map((s) => s.card_id)));
        const recs = {};
        valid.forEach((s) => { recs[s.card_id] = s.id; });
        setStarredRecords(recs);
        base44.entities.ExamQuestion.count({ deck_id: id })
          .then((n) => setExamCount(n || 0))
          .catch(() => setExamCount(0));
      } catch {
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id, reloadKey]);

  const reload = () => setReloadKey((k) => k + 1);

  const setVisibility = async (next) => {
    // A class or group set is always private, whatever the caller sent.
    const effective = deck?.classroom_id ? "private" : next;
    if (effective === "public") {
      const assignments = await base44.entities.Assignment.filter({ deck_id: id }).catch(() => []);
      if (assignments.length) {
        toast({ description: "You can't make a classroom set public. To make a set public, unassign it from a class first.", variant: "destructive" });
        return;
      }
    }
    // Before exposing a deck publicly or via an unlisted link, scan it for
    // inappropriate or copyrighted material (text + card photos). Block the
    // change if it's flagged; repeated flags auto-suspend the account.
    if (effective === "public" || effective === "unlisted") {
      setModerating(true);
      try {
        const res = await base44.functions.invoke("moderateDeck", { deck_id: id, visibility: effective });
        const v = res?.data || {};
        if (v.flagged) {
          toast({
            description: `This deck can't be made ${effective}: ${v.category} content detected. ${v.reason || ""}`,
            variant: "destructive",
          });
          if (v.suspended) {
            // Account was just auto-suspended; reload so the suspended screen
            // takes over.
            setTimeout(() => window.location.reload(), 1500);
          }
          return;
        }
      } catch {
        toast({ description: "Couldn't scan this deck for policy violations. Try again in a moment.", variant: "destructive" });
        return;
      } finally {
        setModerating(false);
      }
    }
    const updated = await base44.entities.Deck.update(id, {
      visibility: effective,
      is_public: effective === "public",
      // Leaving public drops the Discover listing; it has to be listed again.
      ...(effective === "public" ? {} : { discover_listed: false }),
    });
    setDeck(updated);
    syncDeckCardsVisibility(id, updated.visibility, updated.classroom_members, updated.classroom_id).catch(() => {});
  };

  // Discover listing is its own switch, gated server-side to verified creators.
  const setDiscoverListed = async (next) => {
    if (discoverBusy) return;
    setDiscoverBusy(true);
    try {
      if (next) {
        const res = await base44.functions.invoke("moderateDeck", { deck_id: id, discover: true });
        if (res?.data?.blocked === "verification") {
          toast({
            description:
              "Listing on Discover needs a verified creator. Your set stays public and shareable — request verification at /verify.",
            variant: "destructive",
          });
          return;
        }
      }
      const updated = await base44.entities.Deck.update(id, { discover_listed: next });
      setDeck(updated);
    } catch (e) {
      toast({
        description: e?.response?.data?.error || "Couldn't change the Discover listing. Try again.",
        variant: "destructive",
      });
    } finally {
      setDiscoverBusy(false);
    }
  };

  const shareDeck = async () => {
    const url = `${window.location.origin}/deck/${deck.id}`;
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
      || (navigator.maxTouchPoints > 1 && /Mac/i.test(navigator.platform));
    if (isMobile && navigator.share) {
      try {
        await navigator.share({ title: deck.title, url });
        return;
      } catch (e) {
        if (e?.name === "AbortError") return; // user cancelled the share sheet
        // otherwise fall through to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast({ description: "Link copied" });
    } catch {
      toast({ description: "Couldn't copy the link" });
    }
  };

  const copyDeck = async () => {
    if (copying || !user) return;
    setCopying(true);
    try {
      const res = await copyDeckToMine(deck, user);
      toast({
        title: "Copied. It's in My Decks.",
        description: res.partial ? `${res.copied} of ${res.total} cards were copied.` : undefined,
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

  const remove = async () => {
    await base44.entities.Card.deleteMany({ deck_id: id });
    await base44.entities.Deck.delete(id);
    navigate("/");
  };

  const toggleStar = async (cardId) => {
    if (starredIds.has(cardId)) {
      try {
        await base44.entities.UserCardStar.delete(starredRecords[cardId]);
        setStarredIds((prev) => { const n = new Set(prev); n.delete(cardId); return n; });
        setStarredRecords((prev) => { const n = { ...prev }; delete n[cardId]; return n; });
      } catch { /* ignore */ }
    } else {
      try {
        const rec = await base44.entities.UserCardStar.create({ card_id: cardId, deck_id: id });
        setStarredIds((prev) => new Set(prev).add(cardId));
        setStarredRecords((prev) => ({ ...prev, [cardId]: rec.id }));
      } catch { /* ignore */ }
    }
  };

  // Whether this set feeds the user's smart review queue. Per user, and a row is
  // written only when the switch is used.
  useEffect(() => {
    if (!user?.email || !id) return;
    let cancelled = false;
    loadExcludedDeckIds(user)
      .then((excluded) => { if (!cancelled) setIncludeInReview(!excluded.has(id)); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [id, user?.email]);

  const toggleIncludeInReview = async (next) => {
    setIncludeInReview(next);
    try {
      await setDeckIncluded(user, id, next);
      invalidateDueCounts(user.email);
    } catch {
      setIncludeInReview(!next);
      toast({ description: "Couldn't save that change. Try again.", variant: "destructive" });
    }
  };

  if (loading)
    return (
      <div className="min-h-screen flex items-center justify-center font-mono text-xs uppercase tracking-widest text-muted-foreground">
        Loading…
      </div>
    );
  if (loadError)
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-4">
        <LoadError message="Couldn't load this deck." onRetry={reload} className="w-full max-w-md" />
        <Link to="/" className="font-mono text-xs uppercase tracking-widest text-primary">
          ← Back home
        </Link>
      </div>
    );
  if (deck === false)
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p className="font-body text-sm text-muted-foreground">Deck not found.</p>
        <Link to="/" className="font-mono text-xs uppercase tracking-widest text-primary">
          ← Back home
        </Link>
      </div>
    );

  const { targetLang: resolvedTarget } = resolveDeckLanguages(deck, cards);
  const vis = deckVisibility(deck);
  const deckBadges = creatorBadges(deck);
  const dueCount = includeInReview === false ? 0 : (dueCounts[id] || 0);

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-6 py-12">
        <Link to="/" className="font-mono text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground">
          ← Library
        </Link>

        <div className="mt-6 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <span
              className={`inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest px-2 py-1 border rounded-md ${
                vis === "public"
                  ? "border-blue-200 dark:border-blue-800 text-primary bg-blue-50 dark:bg-blue-950/30"
                  : vis === "unlisted"
                  ? "border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30"
                  : "border-border text-muted-foreground"
              }`}
            >
              {vis === "public" ? <Globe className="w-3 h-3" /> : vis === "unlisted" ? <Link2 className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
              {vis === "public" ? "Public" : vis === "unlisted" ? "Unlisted" : "Private"}
            </span>
            {deck.classroom_id && (
              <span className="ml-2 inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest px-2 py-1 border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/30 rounded-md">
                <School className="w-3 h-3" /> Class
              </span>
            )}
            <div className="mt-3 flex items-center gap-3">
              <h1 className="font-display text-5xl text-foreground tracking-tight">{deck.title}</h1>
              <button
                onClick={shareDeck}
                title="Share"
                className="p-2 border border-border text-muted-foreground hover:text-primary hover:border-primary transition-colors rounded-md shrink-0"
              >
                <Share2 className="w-4 h-4" />
              </button>
              {user && !ban && !isDeckOwner(deck, user) && (
                <button
                  onClick={copyDeck}
                  disabled={copying}
                  className="inline-flex items-center gap-1.5 px-3 py-2 border border-border text-muted-foreground hover:text-primary hover:border-primary transition-colors rounded-md font-mono text-[10px] uppercase tracking-widest disabled:opacity-50 shrink-0"
                >
                  {copying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Copy className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">Copy to my decks</span>
                  <span className="sr-only sm:hidden">Copy to my decks</span>
                </button>
              )}
              {user && favLoaded && (
                <FavouriteButton
                  favourited={!!favRecordId}
                  onToggle={toggleFavourite}
                  size="w-4 h-4"
                  className="border border-border p-2 shrink-0"
                />
              )}
            </div>
            {creatorName(deck) && (
              <Link
                to={`/profile/${deckOwnerId(deck)}`}
                className="mt-2 inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground hover:text-primary transition-colors"
              >
                <User className="w-3.5 h-3.5 text-blue-500" />
                Created by <span className="text-foreground">{creatorName(deck)}</span>
                <UserBadges
                  verified={deckBadges.verified}
                  admin={deckBadges.admin}
                  className="ml-0.5"
                  size="h-3.5 w-3.5"
                />
              </Link>
            )}
            {deck.description && (
              <p className="mt-3 font-body text-sm text-muted-foreground max-w-lg">{deck.description}</p>
            )}
            <div className="mt-3 flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-mono text-muted-foreground">
                <Layers className="w-3.5 h-3.5" /> {cardsFailed ? "—" : cards.length} cards
              </span>
              {dueCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-widest px-1.5 py-0.5 border border-amber-300 dark:border-amber-700 text-amber-600 dark:text-amber-400 rounded">
                  <CalendarClock className="w-3 h-3" /> {dueCount} due
                </span>
              )}
              {deck.tags?.map((t) => (
                <span key={t} className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                  #{t}
                </span>
              ))}
            </div>
            <DeckRating deckId={id} />
          </div>
        </div>

        {/* Study modes */}
        <div className="mt-8">
          <div className="flex items-center justify-between mb-3">
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Study modes</p>
            {starredIds.size > 0 && (
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={starredOnly}
                  onChange={(e) => setStarredOnly(e.target.checked)}
                  className="accent-primary"
                />
                <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                  Starred only ({starredIds.size})
                </span>
              </label>
            )}
          </div>
          {dueCount > 0 ? (
            <Link
              to={`/study/${id}/smart`}
              className="mb-3 group p-5 border border-primary/40 bg-blue-50/60 dark:bg-blue-950/20 hover:border-primary transition-colors flex items-center justify-between rounded-md"
            >
              <div className="flex items-center gap-3 flex-wrap">
                <CalendarClock className="w-4 h-4 text-primary" />
                <span className="font-display text-xl text-foreground">
                  Smart review · {dueCount} due
                </span>
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  Spaced repetition
                </span>
              </div>
              <Play className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
            </Link>
          ) : includeInReview === false ? (
            <p className="mb-3 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              Left out of smart review. Turn it back on below to see due cards.
            </p>
          ) : (
            <p className="mb-3 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              Nothing due in this set. Come back tomorrow, or study anyway.
            </p>
          )}
          {isDeckOwner(deck, user) && (
            <div className="mb-3 flex items-center justify-between gap-3 border border-border bg-card rounded-md px-4 py-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  Include in smart review
                </p>
                <p className="mt-1 font-body text-xs text-muted-foreground">
                  Turned off, this set is skipped in your due queue and today's count. Review history is kept.
                </p>
              </div>
              <Switch
                checked={includeInReview !== false}
                onCheckedChange={toggleIncludeInReview}
                aria-label="Include this set in smart review"
              />
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { mode: "flashcards", label: "Flashcards" },
              { mode: "quiz", label: "Practice" },
              { mode: "type", label: "Type" },
              { mode: "test", label: "Test" },
              { mode: "grid", label: "Grid" },
              ...(deck.is_two_languages ? [{ mode: "speaking", label: "Speaking" }] : []),
            ].map((m) => (
              <Link
                key={m.mode}
                to={`/study/${id}/${m.mode}${starredOnly ? "?starred=1" : ""}`}
                className="group p-5 border border-border bg-card hover:border-primary transition-colors flex items-center justify-between"
              >
                <span className="font-display text-xl text-foreground">{m.label}</span>
                <Play className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
              </Link>
            ))}
          </div>

          {/* Exam practice (beta) — early-access flag, open to everyone today */}
          {isFeatureOpen("examPractice", verified) && (
            <Link
              to={`/exam/${id}`}
              className="mt-3 group p-5 border border-border bg-card hover:border-primary transition-colors flex items-center justify-between rounded-md"
            >
              <div className="flex items-center gap-3 flex-wrap">
                <span className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <GraduationCap className="w-4.5 h-4.5 text-primary" />
                </span>
                <span className="font-display text-xl text-foreground">Exam practice</span>
                <BetaBadge />
                {examCount !== null && examCount > 0 && (
                  <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    {examCount} {examCount === 1 ? "question" : "questions"}
                  </span>
                )}
              </div>
              <Play className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
            </Link>
          )}
        </div>

        {/* Settings strip */}
        <div className="mt-8">
          {isDeckOwner(deck, user) ? (
            <DeckSettingsPanel
              deck={deck}
              cards={cards}
              starredIds={starredIds}
              visibility={vis}
              onVisibilityChange={setVisibility}
              discoverBusy={discoverBusy}
              onDiscoverToggle={setDiscoverListed}
              verified={verified}
              moderating={moderating}
              onDelete={remove}
            />
          ) : (
            <ExportMenu deck={deck} cards={cards} starredIds={starredIds} />
          )}
        </div>

        {/* Cards list */}
        <div className="mt-10">
          <div className="flex items-center gap-3 mb-4">
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">All cards</p>
            {starredIds.size > 0 && (
              <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-widest text-amber-500">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> {starredIds.size} starred
              </span>
            )}
          </div>
          {cardsFailed ? (
            <LoadError message="Couldn't load this deck's cards." onRetry={reload} />
          ) : cards.length === 0 ? (
            <p className="font-body text-sm text-muted-foreground">This deck has no cards yet.</p>
          ) : (
            <div className="divide-y divide-border border border-border">
              {cards.map((c, i) => (
                <motion.div
                  key={c.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.04 }}
                  className="p-4 cursor-pointer"
                  onClick={() => setFlippedIndex(flippedIndex === i ? null : i)}
                >
                  <div className="flex items-start gap-3">
                    <span className="font-mono text-xs text-muted-foreground pt-0.5">{i + 1}</span>
                    <div className="flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-display text-lg text-foreground">{c.front}</p>
                        <StarToggle starred={starredIds.has(c.id)} onToggle={() => toggleStar(c.id)} />
                      </div>
                      {flippedIndex === i && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          className="mt-2 flex items-start gap-2 font-body text-sm text-muted-foreground border-l-2 border-primary pl-3"
                        >
                          <span className="flex-1">{c.back}</span>
                          {deck.is_two_languages && <SpeakButton text={c.back} lang={resolvedTarget} />}
                        </motion.div>
                      )}
                      {flippedIndex !== i && (
                        <p className="mt-1 font-body text-xs text-muted-foreground italic">
                          {c.back.slice(0, 60)}
                          {c.back.length > 60 ? "…" : ""}
                        </p>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}