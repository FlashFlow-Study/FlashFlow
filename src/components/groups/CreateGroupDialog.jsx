import React, { useState } from "react";
import { Loader2, Copy, Check, MessageCircle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { groupAction, groupError, inviteLink, whatsappLink } from "@/lib/studyGroups";

export default function CreateGroupDialog({ open, onOpenChange, onCreated }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [subject, setSubject] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState(null);
  const [copied, setCopied] = useState(false);

  const reset = () => {
    setName("");
    setDescription("");
    setSubject("");
    setError("");
    setCreated(null);
  };

  const submit = async () => {
    setError("");
    if (!name.trim()) {
      setError("Give your group a name.");
      return;
    }
    setSaving(true);
    try {
      const data = await groupAction("create", { name, description, subject });
      setCreated(data.group);
      onCreated?.();
    } catch (e) {
      setError(groupError(e, "Couldn't create the group."));
    } finally {
      setSaving(false);
    }
  };

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink(created.join_code));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">
            {created ? "Group created" : "Create a group"}
          </DialogTitle>
        </DialogHeader>

        {created ? (
          <div className="space-y-4">
            <p className="font-body text-sm text-muted-foreground">
              Share this code or link so people can join <span className="text-foreground">{created.name}</span>.
            </p>
            <div className="p-4 border border-border rounded-md text-center">
              <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Join code</p>
              <p className="mt-1 font-mono text-3xl tracking-[0.3em] text-foreground">{created.join_code}</p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                onClick={copyInvite}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-border font-mono text-[11px] uppercase tracking-widest hover:border-primary transition-colors rounded-md"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-positive" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Link copied" : "Copy invite link"}
              </button>
              <a
                href={whatsappLink(created.join_code, created.name)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground font-mono text-[11px] uppercase tracking-widest hover:opacity-90 transition-opacity rounded-md"
              >
                <MessageCircle className="w-3.5 h-3.5" /> Share on WhatsApp
              </a>
              <button
                onClick={() => {
                  reset();
                  onOpenChange(false);
                }}
                className="px-4 py-2.5 font-mono text-[11px] uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Group name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Year 11 Biology"
                className="w-full mt-1.5 px-4 py-3 bg-background border border-border font-body text-sm focus:outline-none focus:border-primary rounded-md"
              />
            </div>
            <div>
              <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Description (optional)</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What are you revising?"
                className="w-full mt-1.5 px-4 py-3 bg-background border border-border font-body text-sm focus:outline-none focus:border-primary rounded-md"
              />
            </div>
            <div>
              <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Subject (optional)</label>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Biology"
                maxLength={60}
                className="w-full mt-1.5 px-4 py-3 bg-background border border-border font-body text-sm focus:outline-none focus:border-primary rounded-md"
              />
            </div>
            {error && <p className="font-body text-sm text-destructive">{error}</p>}
            <div className="flex gap-3">
              <button
                onClick={submit}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-3 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest disabled:opacity-40 hover:opacity-90 transition-opacity rounded-md"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {saving ? "Creating…" : "Create group"}
              </button>
              <button
                onClick={() => onOpenChange(false)}
                className="px-5 py-3 border border-border font-mono text-xs uppercase tracking-widest hover:border-primary transition-colors rounded-md"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}