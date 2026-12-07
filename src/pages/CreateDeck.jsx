import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Plus, Trash2, Sparkles, Upload } from "lucide-react";
import AiScanPanel from "@/components/create/AiScanPanel";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import ImportPanel from "@/components/ImportPanel";
import SpecialCharToolbar from "@/components/SpecialCharToolbar";
import TagSuggestions from "@/components/TagSuggestions";
import { suggestTags } from "@/lib/suggestTags";
import LanguagePairSelect from "@/components/LanguagePairSelect";
import { DEFAULT_SOURCE_LANG, DEFAULT_TARGET_LANG } from "@/lib/deckLanguages";
import SwapSidesButton from "@/components/SwapSidesButton";
import CardImageUpload from "@/components/CardImageUpload";
import { syncDeckCardsVisibility } from "@/lib/syncCardVisibility";
import { CLASS_DECK_PRIVATE_NOTE } from "@/lib/deckVisibility";
import { toast } from "@/components/ui/use-toast";
import DraftNotice from "@/components/DraftNotice";
import { readDraft, writeDraft, clearDraft, draftHasContent } from "@/lib/draftDeck";

export default function CreateDeck() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const classroomId = params.get("classroom_id") || "";
  const [classrooms, setClassrooms] = useState([]);
  const [selectedClassroom, setSelectedClassroom] = useState(classroomId);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [tags, setTags] = useState("");
  const [cards, setCards] = useState([{ front: "", back: "", orientation: "normal", term_image_url: "", definition_image_url: "" }]);
  const [mode, setMode] = useState(
    params.get("ai") === "1" ? "ai" : params.get("import") === "1" ? "import" : "manual"
  );
  const [count, setCount] = useState(12);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [isTwoLanguages, setIsTwoLanguages] = useState(false);
  const [sourceLang, setSourceLang] = useState("");
  const [targetLang, setTargetLang] = useState("");
  const [selectedFolder, setSelectedFolder] = useState("");
  const [folders, setFolders] = useState([]);
  const [ownerId, setOwnerId] = useState("");
  const [admins, setAdmins] = useState([]);
  const activeInputRef = React.useRef(null);
  const [draftReady, setDraftReady] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState(null);
  const [draftRestored, setDraftRestored] = useState(false);
  const draftDataRef = React.useRef(null);
  const skipNextSaveRef = React.useRef(false);

  const suggestions = useMemo(
    () => suggestTags(cards, title, description),
    [cards, title, description]
  );
  const currentTags = tags.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);
  const addSuggestedTag = (t) => {
    const list = tags.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
    if (!list.includes(t.toLowerCase())) setTags([...list, t.toLowerCase()].join(", "));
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

  useEffect(() => {
    if (user?.is_teacher) {
      base44.entities.Classroom.list("-created_date", 100)
        .then((list) => setClassrooms(list.filter((c) => c.created_by_id === user.id && (c.type || "class") !== "group")))
        .catch(() => {});
    }
    base44.entities.Folder.list("-created_date", 100)
      .then((list) => setFolders(list))
      .catch(() => {});
  }, [user?.id]);

  // Admins can create a set directly on another admin's account.
  useEffect(() => {
    if (user?.role !== "admin") return;
    base44.entities.User.list("-created_date", 500)
      .then((list) => {
        const seen = new Set([user.id]);
        const options = list
          .filter((u) => u.role === "admin" && !seen.has(u.id) && seen.add(u.id))
          .map((u) => ({ id: u.id, email: u.email || "", label: u.full_name || u.email || u.id }))
          .sort((a, b) => a.label.localeCompare(b.label));
        setAdmins(options);
      })
      .catch(() => {});
  }, [user?.id, user?.role]);

  // Pick up whatever this user was last typing here, so an accidental click
  // away never loses their work.
  useEffect(() => {
    if (!user?.id) return;
    const draft = readDraft(user.id, classroomId);
    if (draft?.data) {
      const d = draft.data;
      if (typeof d.title === "string") setTitle(d.title);
      if (typeof d.description === "string") setDescription(d.description);
      if (typeof d.tags === "string") setTags(d.tags);
      if (typeof d.isPublic === "boolean") setIsPublic(d.isPublic);
      if (typeof d.isTwoLanguages === "boolean") setIsTwoLanguages(d.isTwoLanguages);
      if (typeof d.sourceLang === "string") setSourceLang(d.sourceLang);
      if (typeof d.targetLang === "string") setTargetLang(d.targetLang);
      if (typeof d.selectedFolder === "string") setSelectedFolder(d.selectedFolder);
      if (typeof d.selectedClassroom === "string") setSelectedClassroom(d.selectedClassroom);
      if (typeof d.ownerId === "string") setOwnerId(d.ownerId);
      if (typeof d.mode === "string") setMode(d.mode);
      if (typeof d.count === "number") setCount(d.count);
      if (Array.isArray(d.cards) && d.cards.length) {
        setCards(
          d.cards.map((c) => ({
            front: c?.front || "",
            back: c?.back || "",
            orientation: c?.orientation || "normal",
            term_image_url: c?.term_image_url || "",
            definition_image_url: c?.definition_image_url || "",
          }))
        );
      }
      setDraftSavedAt(draft.saved_at || null);
      setDraftRestored(true);
      // Don't immediately overwrite the restored draft's original save time.
      skipNextSaveRef.current = true;
    }
    setDraftReady(true);
  }, [user?.id, classroomId]);

  // Autosave a moment after typing stops. The latest values also sit in a ref
  // so leaving the page flushes anything the timer hasn't written yet.
  useEffect(() => {
    if (!draftReady || !user?.id) return;
    const data = {
      title,
      description,
      tags,
      isPublic,
      isTwoLanguages,
      sourceLang,
      targetLang,
      selectedFolder,
      selectedClassroom,
      ownerId,
      mode,
      count,
      cards,
    };
    draftDataRef.current = data;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      if (!draftHasContent(data)) {
        clearDraft(user.id, classroomId);
        setDraftSavedAt(null);
        return;
      }
      writeDraft(user.id, classroomId, data);
      setDraftSavedAt(new Date().toISOString());
      setDraftRestored(false);
    }, 500);
    return () => clearTimeout(timer);
  }, [
    draftReady,
    user?.id,
    classroomId,
    title,
    description,
    tags,
    isPublic,
    isTwoLanguages,
    sourceLang,
    targetLang,
    selectedFolder,
    selectedClassroom,
    ownerId,
    mode,
    count,
    cards,
  ]);

  // Clicking off the page before the timer fires still keeps the draft.
  useEffect(() => {
    return () => {
      const data = draftDataRef.current;
      if (data && user?.id && draftHasContent(data)) writeDraft(user.id, classroomId, data);
    };
  }, [user?.id, classroomId]);

  const discardDraft = () => {
    if (user?.id) clearDraft(user.id, classroomId);
    draftDataRef.current = null;
    setTitle("");
    setDescription("");
    setTags("");
    setIsPublic(false);
    setIsTwoLanguages(false);
    setSourceLang("");
    setTargetLang("");
    setSelectedFolder("");
    setSelectedClassroom(classroomId);
    setOwnerId("");
    setMode("manual");
    setCount(12);
    setCards([{ front: "", back: "", orientation: "normal", term_image_url: "", definition_image_url: "" }]);
    setError("");
    setDraftSavedAt(null);
    setDraftRestored(false);
  };

  const handleImport = (result) => {
    if (result.title) setTitle(result.title);
    if (result.description !== undefined) setDescription(result.description || "");
    if (result.is_public !== undefined) setIsPublic(!!result.is_public);
    if (result.tags) setTags(Array.isArray(result.tags) ? result.tags.join(", ") : "");
    setCards(result.cards.map((c) => ({ front: c.front, back: c.back, term_image_url: c.term_image_url || "", definition_image_url: c.definition_image_url || "" })));
    setMode("manual");
  };

  const updateCard = (i, field, val) => {
    setCards((c) => c.map((card, idx) => (idx === i ? { ...card, [field]: val } : card)));
  };
  const addCard = () => setCards((c) => [...c, { front: "", back: "", orientation: "normal", term_image_url: "", definition_image_url: "" }]);
  const removeCard = (i) => setCards((c) => c.filter((_, idx) => idx !== i));
  const swapCardSide = (i) => {
    setCards((c) => c.map((card, idx) => (idx === i ? { ...card, orientation: card.orientation === "swapped" ? "normal" : "swapped" } : card)));
    toast({ description: "Sides swapped — tap again to reverse" });
  };

  // Cards scanned from a photo or a notes file land in the editor below, where
  // they can be checked and edited before the set is saved.
  const handleScannedCards = ({ cards: scanned }) => {
    const list = (scanned || []).filter((c) => c?.front && c?.back);
    if (!list.length) {
      setError("Couldn't find any cards in that. Try a clearer photo or a different file.");
      return;
    }
    setCards(
      list.map((c) => ({
        front: c.front,
        back: c.back,
        orientation: "normal",
        term_image_url: "",
        definition_image_url: "",
      }))
    );
    setMode("manual");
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
    setSaving(true);
    try {
      let classroomMembers = [];
      let classroomName = "";
      if (selectedClassroom) {
        const classroom = classrooms.find((c) => c.id === selectedClassroom);
        classroomName = classroom?.name || "";
        const memberships = await base44.entities.ClassroomMembership.filter({
          classroom_id: selectedClassroom,
          status: "joined",
        });
        classroomMembers = memberships.map((m) => m.user_id).filter(Boolean);
      }
      const wantsPublic = !selectedClassroom && isPublic;
      const owner = admins.find((a) => a.id === ownerId);
      // Always create the deck private first. A set that is meant to be public
      // has to pass the content scan before anyone else can read it, so it is
      // created locked down, scanned, then published only if it comes back clean.
      const deck = await base44.entities.Deck.create({
        title: title.trim(),
        description: description.trim(),
        is_public: false,
        visibility: "private",
        tags: tags
          .split(",")
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean),
        classroom_id: selectedClassroom || undefined,
        classroom_name: classroomName,
        classroom_members: classroomMembers,
        is_two_languages: isTwoLanguages,
        source_lang: sourceLang || undefined,
        target_lang: targetLang || undefined,
        folder_id: selectedFolder || undefined,
        owner_user_id: owner?.id,
        owner_email: owner?.email,
      });
      await base44.entities.Card.bulkCreate(
        valid.map((c, i) => ({
          deck_id: deck.id,
          front: c.front.trim(),
          back: c.back.trim(),
          order: i,
          orientation: c.orientation || "normal",
          term_image_url: c.term_image_url || undefined,
          definition_image_url: c.definition_image_url || undefined,
          deck_is_public: false,
          deck_classroom_members: classroomMembers,
        }))
      );

      // Sets created as public are scanned here, at creation, exactly like the
      // public toggle on an existing set. A flagged set stays private (nothing
      // is lost) and the reason is shown.
      if (wantsPublic) {
        try {
          const res = await base44.functions.invoke("moderateDeck", { deck_id: deck.id, visibility: "public" });
          const v = res?.data || {};
          if (v.flagged) {
            toast({
              description: `This set was saved as private: ${v.category} content detected. ${v.reason || ""}`,
              variant: "destructive",
            });
            if (v.suspended) setTimeout(() => window.location.reload(), 1500);
          } else {
            await base44.entities.Deck.update(deck.id, { is_public: true, visibility: "public" });
            await syncDeckCardsVisibility(deck.id, "public", []);
          }
        } catch {
          toast({
            description:
              "Couldn't scan this set, so it was saved as private. You can try making it public from the set's page.",
            variant: "destructive",
          });
        }
      }

      // The set is saved, so the draft is no longer needed.
      if (user?.id) clearDraft(user.id, classroomId);
      draftDataRef.current = null;
      navigate(`/deck/${deck.id}`);
    } catch (e) {
      setError(e.response?.data?.error || "Couldn't save your deck.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-6 py-12">
        <Link to="/" className="font-mono text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground">
          ← Back
        </Link>
        <h1 className="font-display text-5xl text-foreground mt-6 tracking-tight">New deck</h1>

        {draftSavedAt && (
          <DraftNotice savedAt={draftSavedAt} restored={draftRestored} onDiscard={discardDraft} />
        )}

        {/* Mode switch */}
        <div className="flex gap-2 mt-8">
          <button
            onClick={() => setMode("manual")}
            className={`px-4 py-2 font-mono text-xs uppercase tracking-widest border transition-colors ${
              mode === "manual"
                ? "border-primary text-primary"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            <Plus className="w-3.5 h-3.5 inline mr-1.5" /> Manual
          </button>
          <button
            onClick={() => setMode("ai")}
            className={`px-4 py-2 font-mono text-xs uppercase tracking-widest border transition-colors ${
              mode === "ai"
                ? "border-primary text-primary"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 inline mr-1.5" /> AI generate
          </button>
          <button
            onClick={() => setMode("import")}
            className={`px-4 py-2 font-mono text-xs uppercase tracking-widest border transition-colors ${
              mode === "import"
                ? "border-primary text-primary"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            <Upload className="w-3.5 h-3.5 inline mr-1.5" /> Import
          </button>
        </div>

        {/* Deck meta */}
        <div className="mt-8 space-y-4">
          <div>
            <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Biology — Cell Structure"
              className="w-full mt-1 px-4 py-3 bg-card border border-border font-body text-sm focus:outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Optional"
              className="w-full mt-1 px-4 py-3 bg-card border border-border font-body text-sm focus:outline-none focus:border-primary resize-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Tags</label>
              <input
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="science, biology"
                className="w-full mt-1 px-4 py-3 bg-card border border-border font-body text-sm focus:outline-none focus:border-primary"
              />
              <TagSuggestions suggestions={suggestions} currentTags={currentTags} onAdd={addSuggestedTag} />
            </div>
            <div>
              <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Privacy</label>
              {selectedClassroom ? (
                <p className="w-full mt-1 px-4 py-3 bg-muted border border-border font-body text-xs text-muted-foreground leading-relaxed">
                  {CLASS_DECK_PRIVATE_NOTE}
                </p>
              ) : (
                <button
                  onClick={() => setIsPublic((p) => !p)}
                  className="w-full mt-1 px-4 py-3 bg-card border border-border font-mono text-xs uppercase tracking-widest flex items-center justify-between hover:border-primary transition-colors"
                >
                  <span className={isPublic ? "text-primary" : "text-muted-foreground"}>
                    {isPublic ? "Public" : "Private"}
                  </span>
                  <span className={`w-10 h-5 rounded-full relative transition-colors ${isPublic ? "bg-primary" : "bg-border"}`}>
                    <span
                      className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${
                        isPublic ? "left-5" : "left-0.5"
                      }`}
                    />
                  </span>
                </button>
              )}
              {!selectedClassroom && (
                <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">
                  Public sets are shareable by link. Listing in Discover is a separate step on the set's page.
                </p>
              )}
            </div>
          </div>
          {classrooms.length > 0 && (
            <div>
              <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Classroom</label>
              <select
                value={selectedClassroom}
                onChange={(e) => setSelectedClassroom(e.target.value)}
                className="w-full mt-1 px-4 py-3 bg-card border border-border font-body text-sm focus:outline-none focus:border-primary rounded-md"
              >
                <option value="">None — personal deck</option>
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              {selectedClassroom && (
                <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">
                  This deck will be private — only class members can access it.
                </p>
              )}
            </div>
          )}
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

        {/* AI mode */}
        {mode === "ai" ? (
          <AiScanPanel
            onParsed={handleScannedCards}
            onError={setError}
            count={count}
            onCountChange={setCount}
          />
        ) : mode === "import" ? (
          <div className="mt-8">
            <ImportPanel onParsed={handleImport} onError={setError} />
            <p className="mt-4 font-mono text-[11px] text-muted-foreground">
              After importing, review and edit the cards below before saving.
            </p>
          </div>
        ) : (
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
                className="p-4 border border-border bg-card"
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
                        className="w-full px-3 py-2.5 bg-background border border-border font-body text-sm focus:outline-none focus:border-primary"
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
                        className="w-full px-3 py-2.5 bg-background border border-border font-body text-sm focus:outline-none focus:border-primary"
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
              className="w-full p-3 border border-dashed border-border font-mono text-xs uppercase tracking-widest text-muted-foreground hover:border-primary hover:text-primary transition-colors"
            >
              <Plus className="w-4 h-4 inline mr-1.5" /> Add card
            </button>
          </div>
        )}

        {user?.role === "admin" && (
          <div className="mt-8">
            <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Owner</label>
            <select
              value={ownerId}
              onChange={(e) => setOwnerId(e.target.value)}
              className="w-full mt-1 px-4 py-3 bg-card border border-border font-body text-sm focus:outline-none focus:border-primary rounded-md"
            >
              <option value="">Me (this account)</option>
              {admins.map((a) => (
                <option key={a.id} value={a.id}>{a.label}</option>
              ))}
            </select>
            <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">
              Create this set on another admin's account.
            </p>
          </div>
        )}

        {error && <p className="mt-6 font-body text-sm text-destructive">{error}</p>}

        <button
          onClick={save}
          disabled={saving}
          className="mt-8 w-full px-6 py-3.5 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest disabled:opacity-40 hover:opacity-90 transition-opacity"
        >
          {saving ? (isPublic && !selectedClassroom ? "Scanning…" : "Saving…") : "Save deck"}
        </button>
      </div>
    </div>
  );
}