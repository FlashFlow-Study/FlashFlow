import React, { useState } from "react";
import { Camera, FileText } from "lucide-react";
import PhotoImport from "@/components/import/PhotoImport";
import NotesFileScan from "@/components/import/NotesFileScan";

/**
 * The AI tab on the create page: no prompt to type — the user scans a photo of
 * a list, or attaches a notes file, and the AI writes the cards from it.
 */
export default function AiScanPanel({ onParsed, onError, count, onCountChange }) {
  const [source, setSource] = useState("photo");

  const tabClass = (active) =>
    `inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-[11px] uppercase tracking-widest border rounded-md transition-colors ${
      active
        ? "border-primary text-primary"
        : "border-slate-200 text-muted-foreground hover:text-foreground"
    }`;

  return (
    <div className="mt-8">
      <div className="flex flex-wrap gap-2 mb-4">
        <button onClick={() => setSource("photo")} className={tabClass(source === "photo")}>
          <Camera className="w-3.5 h-3.5" /> Photo of a list
        </button>
        <button onClick={() => setSource("notes")} className={tabClass(source === "notes")}>
          <FileText className="w-3.5 h-3.5" /> Notes file
        </button>
      </div>

      {source === "photo" ? (
        <PhotoImport onParsed={onParsed} onError={onError} />
      ) : (
        <NotesFileScan
          onParsed={onParsed}
          onError={onError}
          count={count}
          onCountChange={onCountChange}
        />
      )}
    </div>
  );
}