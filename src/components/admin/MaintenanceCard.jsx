import React, { useEffect, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Loader2, Wrench } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { toast } from "@/components/ui/use-toast";

export default function MaintenanceCard() {
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [message, setMessage] = useState("");
  const [estimatedReturn, setEstimatedReturn] = useState("");
  const [bannerEnabled, setBannerEnabled] = useState(false);
  const [bannerMessage, setBannerMessage] = useState("");
  const [bannerStarts, setBannerStarts] = useState("");
  const [bannerEnds, setBannerEnds] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const items = await base44.entities.MaintenanceMode.list(undefined, 1);
        const rec = Array.isArray(items) ? items[0] : null;
        setRecord(rec);
        setEnabled(!!rec?.enabled);
        setMessage(rec?.message || "");
        setEstimatedReturn(rec?.estimated_return || "");
        setBannerEnabled(!!rec?.banner_enabled);
        setBannerMessage(rec?.banner_message || "");
        setBannerStarts((rec?.banner_starts_at || "").slice(0, 16));
        setBannerEnds((rec?.banner_ends_at || "").slice(0, 16));
      } catch {
        /* no record yet — defaults are fine */
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const payload = {
        enabled,
        message: message.trim(),
        estimated_return: estimatedReturn.trim(),
        banner_enabled: bannerEnabled,
        banner_message: bannerMessage.trim(),
        banner_starts_at: bannerStarts,
        banner_ends_at: bannerEnds,
      };
      let result;
      if (record?.id) {
        result = await base44.entities.MaintenanceMode.update(record.id, payload);
      } else {
        result = await base44.entities.MaintenanceMode.create(payload);
      }
      setRecord(result);
      setEnabled(!!result?.enabled);
      toast({
        title: "Saved",
        description: enabled
          ? "Maintenance mode is on — visitors see the maintenance page."
          : bannerEnabled
            ? "The site is live, and the downtime banner is set."
            : "The site is live.",
      });
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Failed to update maintenance mode",
        description: e?.message || "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  const dirty =
    enabled !== !!record?.enabled ||
    message.trim() !== (record?.message || "").trim() ||
    estimatedReturn.trim() !== (record?.estimated_return || "").trim() ||
    bannerEnabled !== !!record?.banner_enabled ||
    bannerMessage.trim() !== (record?.banner_message || "").trim() ||
    bannerStarts !== (record?.banner_starts_at || "") ||
    bannerEnds !== (record?.banner_ends_at || "");

  // Tells the admin what visitors are actually seeing right now.
  const bannerStatus = (() => {
    if (!bannerEnabled) return "";
    const now = Date.now();
    const start = bannerStarts ? new Date(bannerStarts).getTime() : null;
    const end = bannerEnds ? new Date(bannerEnds).getTime() : null;
    if (end && now > end) {
      return "That window has ended, so nothing is showing. Set a new end time or switch the banner off.";
    }
    if (start && now < start) return "Scheduled — the banner appears when the start time arrives.";
    return "Live now — shown on every page until the end time, or until you switch it off.";
  })();

  return (
    <div className="p-6 border border-border bg-card rounded-xl">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="w-11 h-11 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
            <Wrench className="w-5 h-5 text-primary" />
          </span>
          <div>
            <h2 className="font-display text-xl text-foreground tracking-tight">Maintenance mode</h2>
            <p className="mt-1 font-body text-sm text-muted-foreground">
              Take the site offline temporarily. Visitors see a friendly maintenance page; admins
              can still get in to switch it off.
            </p>
          </div>
        </div>
        {loading ? (
          <Loader2 className="w-5 h-5 text-muted-foreground animate-spin shrink-0" />
        ) : (
          <span
            className={`shrink-0 inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono uppercase tracking-widest ${
              enabled
                ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
            }`}
          >
            {enabled ? "Maintenance" : "Live"}
          </span>
        )}
      </div>

      <div className="mt-6 space-y-5">
        <div className="flex items-center justify-between gap-4 p-4 rounded-lg bg-muted/40 border border-border">
          <div>
            <p className="font-body text-sm font-medium text-foreground">Enable maintenance mode</p>
            <p className="font-body text-xs text-muted-foreground mt-0.5">
              {enabled
                ? "The site is currently in maintenance."
                : "The site is currently live."}
            </p>
          </div>
          <Switch
            checked={enabled}
            onCheckedChange={setEnabled}
            disabled={loading || saving}
            aria-label="Toggle maintenance mode"
          />
        </div>

        <div className="space-y-1.5">
          <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Custom message (optional)
          </label>
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="e.g. We're upgrading our study engine. Back soon!"
            rows={3}
            disabled={loading || saving}
          />
        </div>

        <div className="space-y-1.5">
          <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Estimated return (optional)
          </label>
          <Input
            value={estimatedReturn}
            onChange={(e) => setEstimatedReturn(e.target.value)}
            placeholder="e.g. within 2 hours"
            disabled={loading || saving}
          />
        </div>

        <div className="pt-5 border-t border-border space-y-4">
          <div className="flex items-center justify-between gap-4 p-4 rounded-lg bg-muted/40 border border-border">
            <div>
              <p className="font-body text-sm font-medium text-foreground">
                Planned downtime banner
              </p>
              <p className="font-body text-xs text-muted-foreground mt-0.5">
                Announce upcoming maintenance on every page while the site stays up. The banner
                clears itself once the end time passes.
              </p>
            </div>
            <Switch
              checked={bannerEnabled}
              onCheckedChange={setBannerEnabled}
              disabled={loading || saving}
              aria-label="Toggle planned downtime banner"
            />
          </div>

          {bannerEnabled && (
            <>
              <div className="space-y-1.5">
                <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  Banner message
                </label>
                <Textarea
                  value={bannerMessage}
                  onChange={(e) => setBannerMessage(e.target.value)}
                  placeholder="e.g. Smart review will be offline while we upgrade the review engine."
                  rows={2}
                  disabled={loading || saving}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    Starts (optional)
                  </label>
                  <Input
                    type="datetime-local"
                    value={bannerStarts}
                    onChange={(e) => setBannerStarts(e.target.value)}
                    disabled={loading || saving}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    Ends (optional)
                  </label>
                  <Input
                    type="datetime-local"
                    value={bannerEnds}
                    onChange={(e) => setBannerEnds(e.target.value)}
                    disabled={loading || saving}
                  />
                </div>
              </div>

              <p className="font-body text-xs text-muted-foreground">{bannerStatus}</p>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          <Button onClick={save} disabled={loading || saving || !dirty}>
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving…
              </>
            ) : (
              "Save"
            )}
          </Button>
          {dirty && (
            <span className="font-body text-xs text-muted-foreground">Unsaved changes</span>
          )}
        </div>
      </div>
    </div>
  );
}