import React, { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Plus, Trash2, Save, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import SpecialCharToolbar from "@/components/SpecialCharToolbar";
import TagSuggestions from "@/components/TagSuggestions";
import { suggestTags } from "@/lib/suggestTags";
import LanguagePairSelect from "@/components/LanguagePairSelect";
import { DEFAULT_SOURCE_LANG, DEFAULT_TARGET_LANG, resolveDeckLanguages } from "@/lib/deckLanguages";
import SwapSidesButton from "@/components/SwapSidesButton";
import { syncDeckCardsVisibility } from "@/lib/syncCardVisibility";
import { toast } from "@/components/ui/use-toast";
import { deckVisibility, CLASS_DECK_PRIVATE_NOTE } from "@/lib/deckVisibility";
import VisibilityPicker from "@/components/VisibilityPicker";
import CardImageUpload from "@/components/CardImageUpload";
import { useAuth } from "@/lib/AuthContext";
import { deckOwnerId, deckOwnerEmail } from "@/lib/deckOwnership";

export default function EditDeck() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState("private");
  const [tags, setTags] = useState("");
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [isTwoLanguages, setIsTwoLanguages] = useState(false);
  const [sourceLang, setSourceLang] = useState("");
  const [targetLang, setTargetLang] = useState("");
  const [selectedFolder, setSelectedFolder] = useState("");
  const [folders, setFolders] = useState([]);
  const [originalIds, setOriginalIds] = useState([]);
  const [deckClassroomMembers, setDeckClassroomMembers] = useState([]);
  const [deckClassroomId, setDeckClassroomId] = useState("");
  const [ownerSelect, setOwnerSelect] = useState("");
  const [currentOwnerLabel, setCurrentOwnerLabel] = useState("");
  const [admins, setAdmins] = useState([]);
  const activeInputRef = React.useRef(null);

  const suggestions = useMemo(
    () => suggestTags(cards, title, description),
    [cards, title, description]
  );
  const currentTags = tags.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);
  const addSuggestedTag = (t) => {
    const list = tags.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
    if (!list.includes(t.toLowerCase())) setTags([...list, t.toLowerCase()].join(", "));
  };

  useEffect(() => {
    (async () => {
      try {
        const d = await base44.entities.Deck.get(id);
        setTitle(d.title || "");
        setDescription(d.description || "");
        setVisibility(deckVisibility(d));
        setTags((d.tags || []).join(", "));
        setIsTwoLanguages(!!d.is_two_languages);
        setSourceLang(d.source_lang || "");
        setTargetLang(d.target_lang || "");
        setSelectedFolder(d.folder_id || "");
        setDeckClassroomMembers(d.classroom_members || []);
        setDeckClassroomId(d.classroom_id || "");
        setOwnerSelect(d.owner_user_id || "");
        setCurrentOwnerLabel(deckOwnerEmail(d) || deckOwnerId(d) || "—");
        const [c, folderList] = await Promise.all([
          base44.entities.Card.filter({ deck_id: id }, "order", 200),
          base44.entities.Folder.list("-created_date", 100).catch(() => []),
        ]);
        setCards(c.map((card) => ({ id: card.id, front: card.front, back: card.back, order: card.order, orientation: card.orientation || "normal", term_image_url: card.term_image_url || "", definition_image_url: card.definition_image_url || "" })));
        setOriginalIds(c.map((card) => card.id));
        setFolders(folderList);
        // Backfill language defaults for existing two-language decks that have
        // no explicit codes, so pronunciation works and the user can tweak them.
        if (d.is_two_languages && !(d.source_lang && d.target_lang)) {
          const r = resolveDeckLanguages(d, c);
          setSourceLang(r.sourceLang);
          setTargetLang(r.targetLang);
        }
      } catch {
        setError("Deck not found or you don't have permission to edit it.");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  // Admins can move a set between admin accounts.
  useEffect(() => {
    if (user?.role !== "admin") return;
    base44.entities.User.list("-created_date", 500)
      .then((list) => {
        const seen = new Set();
        const options = list
          .filter((u) => u.role === "admin" && !seen.has(u.id) && seen.add(u.id))
          .map((u) => ({ id: u.id, email: u.email || "", label: u.full_name || u.email || u.id }))
          .sort((a, b) => a.label.localeCompare(b.label));
        setAdmins(options);
      })
      .catch(() => {});
  }, [user?.id, user?.role]);

  const updateCard = (i, field, val) => {
    setCards((c) => c.map((card, idx) => (idx === i ? { ...card, [field]: val } : card)));
  };
  const addCard = () => setCards((c) => [...c, { front: "", back: "", orientation: "normal" }]);
  const removeCard = (i) => setCards((c) => c.filter((_, idx) => idx !== i));
  const swapCardSide = (i) => {
    setCards((c) => c.map((card, idx) => (idx === i ? { ...card, orientation: card.orientation === "swapped" ? "normal" : "swapped" } : card)));
    toast({ description: "Sides swapped — tap again to reverse" });
  };
  const toggleTwoLanguages = () => {
    setIsTwoLanguages((v) => {
      const next = !v;
      if (next && !sourceLang && !targetLang) {
        setSourceLang(DEFAULT_SOURCE_LANG);
        setTargetLang(DEFAULT_TARGET_LANG);
      }
      return next;
    });
  };

  const save = async () => {
    setError("");
    if (!title.trim()) {
      setError("Give your deck a title.");
      return;
    }
    const valid = cards.filter((c) => c.front.trim() && c.back.trim());
    if (!valid.length) {
      setError("Add at least one card with both a front and a back.");
      return;
    }
    // A class or group set is always private, whatever the form sent.
    const effectiveVisibility = deckClassroomId ? "private" : visibility;
    if (effectiveVisibility === "public") {
      const assignments = await base44.entities.Assignment.filter({ deck_id: id }).catch(() => []);
      if (assignments.length) {
        setError("You can't make a classroom set public. To make a set public, unassign it from a class first.");
        return;
      }
    }
    setSaving(true);
    try {
      await base44.entities.Deck.update(id, {
        title: title.trim(),
        description: description.trim(),
        is_public: effectiveVisibility === "public",
        visibility: effectiveVisibility,
        // Leaving public drops the Discover listing.
        ...(effectiveVisibility === "public" ? {} : { discover_listed: false }),
        tags: tags.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean),
        is_two_languages: isTwoLanguages,
        source_lang: sourceLang || undefined,
        target_lang: targetLang || undefined,
        folder_id: selectedFolder || undefined,
        owner_user_id: ownerSelect || undefined,
        owner_email: ownerSelect ? admins.find((a) => a.id === ownerSelect)?.email : undefined,
      });
      const indexed = valid.map((c, i) => ({ ...c, front: c.front.trim(), back: c.back.trim(), order: i }));
      const toUpdate = indexed.filter((c) => c.id).map((c) => ({ id: c.id, front: c.front, back: c.back, order: c.order, orientation: c.orientation || "normal", term_image_url: c.term_image_url || undefined, definition_image_url: c.definition_image_url || undefined }));
      const toCreate = indexed.filter((c) => !c.id).map((c) => ({ deck_id: id, front: c.front, back: c.back, order: c.order, orientation: c.orientation || "normal", term_image_url: c.term_image_url || undefined, definition_image_url: c.definition_image_url || undefined }));
      const keptIds = new Set(toUpdate.map((c) => c.id));
      const removedIds = originalIds.filter((oid) => !keptIds.has(oid));
      if (removedIds.length) await base44.entities.Card.deleteMany({ id: { $in: removedIds } });
      if (toUpdate.length) await base44.entities.Card.bulkUpdate(toUpdate);
      if (toCreate.length) await base44.entities.Card.bulkCreate(toCreate);
      await syncDeckCardsVisibility(id, effectiveVisibility, deckClassroomMembers, deckClassroomId);
      // If the deck is being made public or unlisted, scan it for policy
      // violations (text + card photos). If flagged, pull it back to private
      // so it never sits publicly while a flag is unresolved, and surface the
      // reason. The flag itself is already recorded by the scan.
      if (effectiveVisibility === "public" || effectiveVisibility === "unlisted") {
        try {
          const res = await base44.functions.invoke("moderateDeck", { deck_id: id, visibility: effectiveVisibility });
          const v = res?.data || {};
          if (v.flagged) {
            await base44.entities.Deck.update(id, { visibility: "private", is_public: false });
            await syncDeckCardsVisibility(id, "private", deckClassroomMembers, deckClassroomId);
            setError(`This deck can't be made ${effectiveVisibility}: ${v.category} content detected. ${v.reason || ""} It's been kept private.`);
            if (v.suspended) setTimeout(() => window.location.reload(), 1500);
            return;
          }
        } catch {
          // If the scan itself fails after a public save, be safe and pull the
          // deck back to private rather than leave it unscanned in public.
          await base44.entities.Deck.update(id, { visibility: "private", is_public: false });
          await syncDeckCardsVisibility(id, "private", deckClassroomMembers, deckClassroomId);
          setError("Couldn't scan this deck for policy violations. It's been kept private — try again in a moment.");
          return;
        }
      }
      navigate(`/deck/${id}`);
    } catch (e) {
      setError(e.response?.data?.error || "Couldn't save your changes.");
    } finally {
      setSaving(false);
    }
  };

  if (loading)
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );

  return (
    <div className="max-w-3xl mx-auto px-6 py-12">
      <Link to={`/deck/${id}`} className="font-mono text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground">
        ← Back to deck
      </Link>
      <h1 className="font-display text-4xl md:text-5xl text-foreground mt-6 tracking-tight">Edit deck</h1>

      <div className="mt-8 space-y-4">
        <div>
          <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Title</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full mt-1 px-4 py-3 bg-card border border-border font-body text-sm focus:outline-none focus:border-primary rounded-md shadow-sm"
          />
        </div>
        <div>
          <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className="w-full mt-1 px-4 py-3 bg-card border border-border font-body text-sm focus:outline-none focus:border-primary resize-none rounded-md shadow-sm"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Tags</label>
            <input
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="science, biology"
              className="w-full mt-1 px-4 py-3 bg-card border border-border font-body text-sm focus:outline-none focus:border-primary rounded-md shadow-sm"
            />
            <TagSuggestions suggestions={suggestions} currentTags={currentTags} onAdd={addSuggestedTag} />
          </div>
          <div>
            <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Privacy</label>
            <div className="mt-1">
              {deckClassroomId ? (
                <p className="px-4 py-3 bg-muted border border-border font-body text-xs text-muted-foreground leading-relaxed rounded-md">
                  {CLASS_DECK_PRIVATE_NOTE}
                </p>
              ) : (
                <VisibilityPicker block value={visibility} onChange={setVisibility} />
              )}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Folder</label>
            <select
              value={selectedFolder}
              onChange={(e) => setSelectedFolder(e.target.value)}
              className="w-full mt-1 px-4 py-3 bg-card border border-border font-body text-sm focus:outline-none focus:border-primary rounded-md"
            >
              <option value="">No folder</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Two languages?</label>
            <button
              onClick={toggleTwoLanguages}
              className="w-full mt-1 px-4 py-3 bg-card border border-border font-mono text-xs uppercase tracking-widest flex items-center justify-between hover:border-primary transition-colors rounded-md"
            >
              <span className={isTwoLanguages ? "text-primary" : "text-muted-foreground"}>
                {isTwoLanguages ? "Yes" : "No"}
              </span>
              <span className={`w-10 h-5 rounded-full relative transition-colors ${isTwoLanguages ? "bg-primary" : "bg-border"}`}>
                <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${isTwoLanguages ? "left-5" : "left-0.5"}`} />
              </span>
            </button>
            <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">
              If yes, Type mode requires exact spelling.
            </p>
          </div>
        </div>
        {isTwoLanguages && (
          <LanguagePairSelect
            sourceLang={sourceLang}
            setSourceLang={setSourceLang}
            targetLang={targetLang}
            setTargetLang={setTargetLang}
          />
        )}
      </div>

      <div className="mt-8 space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Cards ({cards.length})
          </span>
        </div>
        <div className="p-3 border border-blue-100 dark:border-blue-900/40 bg-blue-50/40 dark:bg-blue-950/20 rounded-md">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-2">
            Special characters — click to insert into the active field
          </p>
          <SpecialCharToolbar activeInputRef={activeInputRef} />
        </div>
        {cards.map((card, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="p-4 border border-border bg-card rounded-md shadow-sm"
          >
            <div className="flex items-start gap-3">
              <span className="font-mono text-xs text-muted-foreground pt-2">{i + 1}</span>
              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <input
                    value={card.front}
                    onChange={(e) => updateCard(i, "front", e.target.value)}
                    onFocus={(e) => { activeInputRef.current = { element: e.target, onChange: (v) => updateCard(i, "front", v) }; }}
                    placeholder="Front (term)"
                    className="w-full px-3 py-2.5 bg-background border border-border font-body text-sm focus:outline-none focus:border-primary rounded-md"
                  />
                  <CardImageUpload
                    value={card.term_image_url}
                    onChange={(url) => updateCard(i, "term_image_url", url)}
                    onRemove={() => updateCard(i, "term_image_url", "")}
                    label="term photo"
                  />
                </div>
                <div className="space-y-1.5">
                  <input
                    value={card.back}
                    onChange={(e) => updateCard(i, "back", e.target.value)}
                    onFocus={(e) => { activeInputRef.current = { element: e.target, onChange: (v) => updateCard(i, "back", v) }; }}
                    placeholder="Back (definition)"
                    className="w-full px-3 py-2.5 bg-background border border-border font-body text-sm focus:outline-none focus:border-primary rounded-md"
                  />
                  <CardImageUpload
                    value={card.definition_image_url}
                    onChange={(url) => updateCard(i, "definition_image_url", url)}
                    onRemove={() => updateCard(i, "definition_image_url", "")}
                    label="definition photo"
                  />
                </div>
              </div>
              <SwapSidesButton
                onClick={() => swapCardSide(i)}
                active={card.orientation === "swapped"}
                className="p-2"
                title="Swap sides"
              />
              <button
                onClick={() => removeCard(i)}
                disabled={cards.length === 1}
                className="p-2 text-muted-foreground hover:text-destructive disabled:opacity-30 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        ))}
        <button
          onClick={addCard}
          className="w-full p-3 border border-dashed border-border font-mono text-xs uppercase tracking-widest text-muted-foreground hover:border-primary hover:text-primary transition-colors rounded-md"
        >
          <Plus className="w-4 h-4 inline mr-1.5" /> Add card
        </button>
      </div>

      {user?.role === "admin" && (
        <div className="mt-8">
          <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Owner</label>
          <select
            value={ownerSelect}
            onChange={(e) => setOwnerSelect(e.target.value)}
            className="w-full mt-1 px-4 py-3 bg-card border border-border font-body text-sm focus:outline-none focus:border-primary rounded-md"
          >
            <option value="">Creator (default)</option>
            {admins.map((a) => (
              <option key={a.id} value={a.id}>{a.label}</option>
            ))}
          </select>
          <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">
            Current owner: {admins.find((a) => a.id === ownerSelect)?.label || currentOwnerLabel}
          </p>
        </div>
      )}

      {error && <p className="mt-6 font-body text-sm text-destructive">{error}</p>}

      <button
        onClick={save}
        disabled={saving}
        className="mt-8 w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest disabled:opacity-40 hover:opacity-90 transition-opacity rounded-md shadow-md shadow-primary/20"
      >
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
        {saving ? "Saving…" : "Save changes"}
      </button>
    </div>
  );
}