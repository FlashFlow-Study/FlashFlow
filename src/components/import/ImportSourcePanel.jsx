import React, { useState } from "react";
import { FileUp } from "lucide-react";
import { cardsFromText } from "@/lib/importPayload";

/**
 * The three ways a set can arrive: the NoteMaster link payload, a pasted
 * CSV/TSV/JSON block, or a .csv/.json file. Each one hands back parsed cards.
 */
export default function ImportSourcePanel({ source, setSource, linkState, cardCount, onParsed, onError }) {
  const [text, setText] = useState("");

  const readBlock = (raw, label) => {
    if (!raw || !raw.trim()) {
      onError(`Paste a ${label} block first.`);
      return;
    }
    try {
      const parsed = cardsFromText(raw);
      if (!parsed.cards.length) {
        onError(`No cards were found in that ${label} block.`);
        return;
      }
      onParsed(parsed);
    } catch {
      onError("That doesn't look like a valid CSV, TSV or JSON set.");
    }
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      onError("That file is larger than 2 MB. Try a smaller set.");
      return;
    }
    try {
      readBlock(await file.text(), "file");
    } catch {
      onError("Couldn't read that file. Try another one.");
    }
  };

  const tab = (key, label) => (
    <button
      key={key}
      onClick={() => setSource(key)}
      className={`px-4 py-2 font-mono text-xs uppercase tracking-widest border transition-colors rounded-md ${
        source === key
          ? "border-primary text-primary"
          : "border-border text-muted-foreground hover:text-foreground"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {tab("link", "Link")}
        {tab("paste", "Paste")}
        {tab("file", "File")}
      </div>

      <div className="mt-4">
        {source === "link" && (
          <div className="border border-border bg-card rounded-md p-4">
            {linkState === "loading" && (
              <p className="font-body text-sm text-muted-foreground">Reading the set from your link…</p>
            )}
            {linkState === "ready" && (
              <p className="font-body text-sm text-foreground">
                {cardCount} {cardCount === 1 ? "card" : "cards"} received from your link.
              </p>
            )}
            {linkState === "error" && (
              <p className="font-body text-sm text-destructive">
                That link didn't contain a readable set. Paste or upload the cards instead.
              </p>
            )}
            {linkState === "empty" && (
              <p className="font-body text-sm text-muted-foreground">
                No set was sent in the link. Paste or upload one, or open the import link from NoteMaster.
              </p>
            )}
          </div>
        )}

        {source === "paste" && (
          <div>
            <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Paste CSV, TSV or JSON
            </label>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={8}
              placeholder={"front,back\nmitochondria,powerhouse of the cell"}
              className="w-full mt-1 px-4 py-3 bg-card border border-border font-mono text-xs focus:outline-none focus:border-primary rounded-md resize-y"
            />
            <button
              onClick={() => readBlock(text, "pasted")}
              className="mt-2 px-4 py-2.5 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest hover:opacity-90 transition-opacity rounded-md"
            >
              Read cards
            </button>
          </div>
        )}

        {source === "file" && (
          <div className="border border-dashed border-border bg-card rounded-md p-6 text-center">
            <FileUp className="w-6 h-6 text-muted-foreground mx-auto mb-2" />
            <label className="inline-flex px-4 py-2.5 border border-border font-mono text-xs uppercase tracking-widest text-foreground hover:border-primary hover:text-primary transition-colors rounded-md cursor-pointer">
              Choose a .csv or .json file
              <input type="file" accept=".csv,.json,text/csv,application/json" onChange={onFile} className="sr-only" />
            </label>
            <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Up to 2 MB
            </p>
          </div>
        )}
      </div>
    </div>
  );
}