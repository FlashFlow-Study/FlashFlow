import React, { useEffect, useState } from "react";
import { Loader2, Radio } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/use-toast";
import {
  SEVERITY_LABEL,
  STATUS_COMPONENTS,
  UPDATE_STATUS_LABEL,
  UPDATE_STATUS_STYLE,
  relativeTime,
} from "@/lib/statusPage";

const STATUSES = ["investigating", "identified", "monitoring", "resolved"];
const SEVERITIES = ["minor", "major", "critical"];
const selectCls =
  "w-full h-10 px-3 bg-background border border-input rounded-md font-body text-sm focus:outline-none focus:border-primary";

export default function StatusUpdateCard() {
  const [updates, setUpdates] = useState(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [status, setStatus] = useState("investigating");
  const [severity, setSeverity] = useState("minor");
  const [component, setComponent] = useState("");
  const [saving, setSaving] = useState(false);
  const [resolvingId, setResolvingId] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const items = await base44.entities.StatusUpdate.list("-created_date", 20);
        setUpdates(Array.isArray(items) ? items : items?.items || []);
      } catch {
        setUpdates([]);
      }
    })();
  }, []);

  const post = async () => {
    if (!title.trim()) {
      toast({ variant: "destructive", title: "A title is required" });
      return;
    }
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const created = await base44.entities.StatusUpdate.create({
        title: title.trim(),
        body: body.trim(),
        status,
        severity,
        component,
        published: true,
        published_at: now,
        resolved_at: status === "resolved" ? now : "",
      });
      setUpdates((prev) => [created, ...(prev || [])].slice(0, 20));
      setTitle("");
      setBody("");
      setStatus("investigating");
      setSeverity("minor");
      setComponent("");
      toast({ title: "Status update posted", description: "It is live on the public status page." });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not post the update", description: e?.message });
    } finally {
      setSaving(false);
    }
  };

  const resolve = async (update) => {
    setResolvingId(update.id);
    try {
      const updated = await base44.entities.StatusUpdate.update(update.id, {
        status: "resolved",
        resolved_at: new Date().toISOString(),
      });
      setUpdates((prev) => (prev || []).map((u) => (u.id === update.id ? { ...u, ...updated } : u)));
      toast({ title: "Marked as resolved" });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not resolve that update", description: e?.message });
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="p-6 border border-border bg-card rounded-xl">
      <div className="flex items-start gap-3">
        <span className="w-11 h-11 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
          <Radio className="w-5 h-5 text-primary" />
        </span>
        <div>
          <h2 className="font-display text-xl text-foreground tracking-tight">Status page</h2>
          <p className="mt-1 font-body text-sm text-muted-foreground">
            Post an update to the public status page, or resolve an open one. Maintenance mode already shows as
            Maintenance there.
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-4">
        <div className="space-y-1.5">
          <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Title</label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Slow loading on study pages"
            disabled={saving}
          />
        </div>

        <div className="space-y-1.5">
          <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            What happened (optional)
          </label>
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="What users are seeing, and what we are doing about it."
            rows={3}
            disabled={saving}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Status</label>
            <select className={selectCls} value={status} onChange={(e) => setStatus(e.target.value)} disabled={saving}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{UPDATE_STATUS_LABEL[s]}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Severity</label>
            <select className={selectCls} value={severity} onChange={(e) => setSeverity(e.target.value)} disabled={saving}>
              {SEVERITIES.map((s) => (
                <option key={s} value={s}>{SEVERITY_LABEL[s]}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Component</label>
            <select className={selectCls} value={component} onChange={(e) => setComponent(e.target.value)} disabled={saving}>
              <option value="">All components</option>
              {STATUS_COMPONENTS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        <Button onClick={post} disabled={saving || !title.trim()}>
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Posting…
            </>
          ) : (
            "Post update"
          )}
        </Button>
      </div>

      <div className="mt-7">
        <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Recent updates</p>
        {updates === null ? (
          <Loader2 className="w-4 h-4 text-muted-foreground animate-spin mt-3" />
        ) : updates.length === 0 ? (
          <p className="mt-3 font-body text-sm text-muted-foreground">No updates yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border border border-border rounded-lg overflow-hidden">
            {updates.map((u) => (
              <li key={u.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-body text-sm text-foreground break-words">{u.title}</p>
                  <p className="mt-0.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    {u.component || "All components"} · {SEVERITY_LABEL[u.severity] || u.severity} ·{" "}
                    {relativeTime(u.published_at || u.created_date)}
                    {!u.published && " · unpublished"}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full border font-mono text-[9px] uppercase tracking-widest ${
                      UPDATE_STATUS_STYLE[u.status] || UPDATE_STATUS_STYLE.investigating
                    }`}
                  >
                    {UPDATE_STATUS_LABEL[u.status] || u.status}
                  </span>
                  {u.status !== "resolved" && (
                    <Button size="sm" variant="outline" onClick={() => resolve(u)} disabled={resolvingId === u.id}>
                      {resolvingId === u.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Resolve"}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}