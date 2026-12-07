import React, { useRef, useState } from "react";
import { FileText, Loader2, Sparkles, X } from "lucide-react";
import { base44 } from "@/api/base44Client";

/**
 * Notes file to cards: attaches a PDF, a text file or a photo of notes, has the
 * AI read it and write cards, then hands them back to the set being created.
 */
export default function NotesFileScan({ onParsed, onError, count, onCountChange }) {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  const pick = (event) => {
    const f = event.target.files?.[0];
    if (!f) return;
    setFile(f);
    setError("");
    onError?.("");
  };

  const scan = async () => {
    if (!file || busy) return;
    setBusy(true);
    setError("");
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({
        file_uri,
        expires_in: 600,
      });
      const res = await base44.functions.invoke("generateCards", {
        file_url: signed_url,
        count,
      });
      const cards = res?.data?.cards || [];
      if (!cards.length) {
        setError("Couldn't make cards from that file. Try a clearer copy or a different page.");
        return;
      }
      onParsed({ cards });
    } catch (e) {
      setError(e?.response?.data?.error || "Couldn't read that file. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-6 border border-slate-200 bg-card rounded-md">
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.txt,.md,image/*"
        onChange={pick}
        className="hidden"
      />

      {file ? (
        <div className="flex items-center justify-between gap-3 px-4 py-3 border border-slate-200 rounded-md bg-background">
          <span className="inline-flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-primary shrink-0" />
            <span className="font-mono text-xs truncate">{file.name}</span>
          </span>
          <button
            onClick={() => {
              setFile(null);
              setError("");
              if (inputRef.current) inputRef.current.value = "";
            }}
            className="p-1 text-muted-foreground hover:text-destructive shrink-0"
            aria-label="Remove attached file"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <button
          onClick={() => inputRef.current?.click()}
          className="w-full min-h-[9rem] border border-dashed border-slate-200 rounded-md flex flex-col items-center justify-center gap-2 text-muted-foreground hover:border-primary hover:text-primary transition-colors p-4"
        >
          <FileText className="w-6 h-6" />
          <span className="font-mono text-xs uppercase tracking-widest">Attach notes</span>
          <span className="font-body text-[11px] text-center">
            A PDF, a text file, or a photo of your notes
          </span>
        </button>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 mt-5">
        <label className="font-mono text-xs text-muted-foreground">
          Cards: <span className="text-foreground">{count}</span>
          <input
            type="range"
            min={4}
            max={30}
            value={count}
            onChange={(e) => onCountChange?.(Number(e.target.value))}
            className="ml-3 accent-primary"
          />
        </label>
        <button
          onClick={scan}
          disabled={!file || busy}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest disabled:opacity-40 hover:opacity-90 transition-opacity rounded-md"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {busy ? "Reading your notes…" : "Create cards"}
        </button>
      </div>

      {error && <p className="mt-4 font-body text-sm text-destructive">{error}</p>}

      <p className="mt-3 font-mono text-[11px] text-muted-foreground">
        The AI reads the attached file and writes the cards, then you review and edit them below
        before saving. Files are stored privately.
      </p>
    </div>
  );
}