import React from "react";
import { AlertTriangle, Loader2, Upload } from "lucide-react";
import { MAX_IMPORT_CARDS } from "@/lib/importPayload";

const PREVIEW_LIMIT = 50;

/**
 * Parsed cards plus the details the user sets before saving: title, folder and
 * private (default) or public.
 */
export default function ImportPreview({
  cards,
  title,
  setTitle,
  folders,
  folderId,
  setFolderId,
  isPublic,
  setIsPublic,
  onSave,
  saving,
  error,
}) {
  const blankRows = cards
    .map((c, i) => (!c.front.trim() || !c.back.trim() ? i + 1 : null))
    .filter(Boolean);
  const shown = cards.slice(0, PREVIEW_LIMIT);

  return (
    <div className="mt-8">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          Preview · {cards.length} {cards.length === 1 ? "card" : "cards"}
        </p>
        <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          Limit {MAX_IMPORT_CARDS}
        </span>
      </div>

      {cards.length === 0 ? (
        <p className="mt-3 font-body text-sm text-muted-foreground">
          Nothing to preview yet. Use the link, paste or upload a set above.
        </p>
      ) : (
        <>
          {blankRows.length > 0 && (
            <p className="mt-3 inline-flex items-start gap-2 font-body text-xs text-destructive">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              {blankRows.length === 1
                ? `Card ${blankRows[0]} is missing a front or a back.`
                : `${blankRows.length} cards are missing a front or a back (rows ${blankRows
                    .slice(0, 6)
                    .join(", ")}${blankRows.length > 6 ? "…" : ""}).`}{" "}
              Fix the set and import it again.
            </p>
          )}

          <div className="mt-4 space-y-4">
            <div>
              <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Title</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Name this set"
                className="w-full mt-1 px-4 py-3 bg-card border border-border font-body text-sm focus:outline-none focus:border-primary rounded-md"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Folder</label>
                <select
                  value={folderId}
                  onChange={(e) => setFolderId(e.target.value)}
                  className="w-full mt-1 px-4 py-3 bg-card border border-border font-body text-sm focus:outline-none focus:border-primary rounded-md"
                >
                  <option value="">No folder</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Privacy</label>
                <button
                  onClick={() => setIsPublic((p) => !p)}
                  className="w-full mt-1 px-4 py-3 bg-card border border-border font-mono text-xs uppercase tracking-widest flex items-center justify-between hover:border-primary transition-colors rounded-md"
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
              </div>
            </div>
          </div>

          <div className="mt-5 divide-y divide-border border border-border rounded-md max-h-[420px] overflow-y-auto">
            {shown.map((c, i) => {
              const bad = !c.front.trim() || !c.back.trim();
              return (
                <div key={i} className={`p-3 flex items-start gap-3 ${bad ? "bg-destructive/5" : ""}`}>
                  <span className="font-mono text-[11px] text-muted-foreground pt-0.5 w-6 shrink-0">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p className={`font-display text-base break-words ${c.front.trim() ? "text-foreground" : "text-destructive italic"}`}>
                      {c.front.trim() || "missing front"}
                    </p>
                    <p className={`font-body text-sm break-words ${c.back.trim() ? "text-muted-foreground" : "text-destructive italic"}`}>
                      {c.back.trim() || "missing back"}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
          {cards.length > PREVIEW_LIMIT && (
            <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Showing {PREVIEW_LIMIT} of {cards.length}
            </p>
          )}
        </>
      )}

      {error && <p className="mt-4 font-body text-sm text-destructive">{error}</p>}

      <button
        onClick={onSave}
        disabled={saving || cards.length === 0}
        className="mt-6 w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest disabled:opacity-40 hover:opacity-90 transition-opacity rounded-md"
      >
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
        {saving ? "Saving…" : `Import ${cards.length} ${cards.length === 1 ? "card" : "cards"}`}
      </button>
    </div>
  );
}