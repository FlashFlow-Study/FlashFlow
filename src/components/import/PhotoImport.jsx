import React, { useRef, useState } from "react";
import { Camera, Image as ImageIcon, Loader2, Plus, Trash2, RotateCw } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";

/**
 * Photo to cards: reads a photo of a vocabulary/definition list with the
 * platform's AI, then shows every pair for review before anything is added.
 * Nothing is saved until the user confirms.
 */
export default function PhotoImport({ onParsed, onError, onSwitchToPaste }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [rows, setRows] = useState(null);
  const cameraRef = useRef(null);
  const uploadRef = useRef(null);

  const pick = (event) => {
    const f = event.target.files?.[0];
    if (!f) return;
    setFile(f);
    setRows(null);
    setError("");
    onError?.("");
    setPreview(URL.createObjectURL(f));
  };

  const extract = async () => {
    if (!file || busy) return;
    setBusy(true);
    setError("");
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({
        file_uri,
        expires_in: 600,
      });
      const res = await base44.functions.invoke("extractCardsFromPhoto", { file_url: signed_url });
      const cards = res?.data?.cards || [];
      if (!cards.length) {
        setError("No word pairs found. Try a clearer photo or crop to the list.");
        return;
      }
      setRows(cards.map((c) => ({ term: c.term, definition: c.definition, include: true })));
    } catch {
      setError("Couldn't read that photo. Try a clearer shot.");
    } finally {
      setBusy(false);
    }
  };

  const update = (index, field, value) => {
    setRows((list) => list.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  };

  const removeRow = (index) => {
    setRows((list) => list.filter((_, i) => i !== index));
  };

  const addRow = () => {
    setRows((list) => [...(list || []), { term: "", definition: "", include: true }]);
  };

  const selected = (rows || []).filter((r) => r.include && r.term.trim() && r.definition.trim());

  const save = () => {
    if (!selected.length) {
      setError("Pick at least one pair with both a term and a definition.");
      return;
    }
    onParsed({
      cards: selected.map((r) => ({ front: r.term.trim(), back: r.definition.trim() })),
    });
  };

  return (
    <div className="p-6 border border-slate-200 bg-card rounded-md">
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={pick}
        className="hidden"
      />
      <input ref={uploadRef} type="file" accept="image/*" onChange={pick} className="hidden" />

      {!preview && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            onClick={() => cameraRef.current?.click()}
            className="w-full min-h-[9rem] border border-dashed border-slate-200 rounded-md flex flex-col items-center justify-center gap-2 text-muted-foreground hover:border-primary hover:text-primary transition-colors p-4"
          >
            <Camera className="w-6 h-6" />
            <span className="font-mono text-xs uppercase tracking-widest">Take photo</span>
            <span className="font-body text-[11px] text-center">Point at your list and snap it</span>
          </button>
          <button
            onClick={() => uploadRef.current?.click()}
            className="w-full min-h-[9rem] border border-dashed border-slate-200 rounded-md flex flex-col items-center justify-center gap-2 text-muted-foreground hover:border-primary hover:text-primary transition-colors p-4"
          >
            <ImageIcon className="w-6 h-6" />
            <span className="font-mono text-xs uppercase tracking-widest">Choose photo</span>
            <span className="font-body text-[11px] text-center">Upload a photo you already have</span>
          </button>
        </div>
      )}

      {preview && (
        <div>
          <div className="flex items-center justify-between gap-3 mb-3">
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Photo preview</p>
            <button
              onClick={() => {
                setFile(null);
                setPreview("");
                setRows(null);
                setError("");
              }}
              className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground hover:text-foreground"
            >
              <RotateCw className="w-3 h-3" /> Change photo
            </button>
          </div>
          <div className="border border-slate-200 rounded-md overflow-hidden max-h-72">
            <Image src={preview} alt="Your study list photo" className="w-full max-h-72 object-contain" fittingType="fit" />
          </div>

          {!rows && (
            <button
              onClick={extract}
              disabled={busy}
              className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest hover:opacity-90 transition-opacity rounded-md disabled:opacity-60"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {busy ? "Reading your list…" : "Extract cards"}
            </button>
          )}
        </div>
      )}

      {error && (
        <p className="mt-4 font-body text-sm text-destructive">
          {error}{" "}
          {onSwitchToPaste && (
            <button onClick={onSwitchToPaste} className="underline font-mono text-[11px] uppercase tracking-widest">
              Use the paste tab
            </button>
          )}
        </p>
      )}

      {rows && (
        <div className="mt-5">
          <div className="flex items-center justify-between gap-3 mb-3">
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Check the pairs ({selected.length} of {rows.length} selected)
            </p>
            <button
              onClick={addRow}
              className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-primary hover:underline"
            >
              <Plus className="w-3 h-3" /> Add row
            </button>
          </div>

          <div className="border border-slate-200 rounded-md divide-y divide-slate-200 max-h-96 overflow-y-auto">
            {rows.map((row, i) => (
              <div key={i} className="flex items-start gap-2 p-2.5">
                <input
                  type="checkbox"
                  checked={row.include}
                  onChange={(e) => update(i, "include", e.target.checked)}
                  className="mt-2.5 accent-primary shrink-0"
                  aria-label={`Include pair ${i + 1}`}
                />
                <input
                  value={row.term}
                  onChange={(e) => update(i, "term", e.target.value)}
                  placeholder="Term"
                  className="w-1/3 px-2.5 py-2 bg-background border border-slate-200 font-body text-sm focus:outline-none focus:border-primary rounded-md"
                />
                <input
                  value={row.definition}
                  onChange={(e) => update(i, "definition", e.target.value)}
                  placeholder="Definition"
                  className="flex-1 px-2.5 py-2 bg-background border border-slate-200 font-body text-sm focus:outline-none focus:border-primary rounded-md"
                />
                <button
                  onClick={() => removeRow(i)}
                  aria-label="Delete row"
                  className="mt-1.5 p-1 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <button
            onClick={save}
            className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest hover:opacity-90 transition-opacity rounded-md"
          >
            Add {selected.length} {selected.length === 1 ? "card" : "cards"}
          </button>
        </div>
      )}

      <p className="mt-3 font-mono text-[11px] text-muted-foreground">
        Extraction is done by AI and can make mistakes, so check the pairs before adding. Term on the left,
        definition on the right — headings and instructions are skipped. Up to 100 pairs per photo.
      </p>
    </div>
  );
}