import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useSeo } from "@/lib/useSeo";
import StatusBanner from "@/components/status/StatusBanner";
import ComponentList from "@/components/status/ComponentList";
import IncidentList from "@/components/status/IncidentList";
import { fallbackCheck } from "@/lib/statusPage";

/**
 * Public status page. Works signed out: the component states come from the
 * statusCheck backend function (service-role reads of MaintenanceMode and open
 * StatusUpdates), and the history is the published updates only.
 */
export default function Status() {
  const [check, setCheck] = useState(null);
  const [incidents, setIncidents] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  useSeo("Status | FlashFlow", "Live status for FlashFlow: what is working, what is degraded, and what we have done about it.");

  const runCheck = async () => {
    setRefreshing(true);
    try {
      const res = await base44.functions.invoke("statusCheck", {});
      const data = res?.data;
      setCheck(data?.ok ? data : fallbackCheck());
    } catch {
      setCheck(fallbackCheck());
    } finally {
      setRefreshing(false);
    }
  };

  const loadIncidents = async () => {
    try {
      const items = await base44.entities.StatusUpdate.filter({ published: true }, "-created_date", 20);
      setIncidents(Array.isArray(items) ? items : items?.items || []);
    } catch {
      setIncidents([]);
    }
  };

  useEffect(() => {
    runCheck();
    loadIncidents();
    const timer = setInterval(() => {
      runCheck();
      loadIncidents();
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-8 py-8 md:py-12">
      <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Live</span>
      <h1 className="mt-2 font-display text-4xl font-bold text-foreground tracking-tight">FlashFlow status</h1>
      <p className="mt-2 font-body text-sm text-muted-foreground max-w-xl">
        Whether FlashFlow is working right now, what is degraded, and what we have done about it. Updates are
        posted by the FlashFlow team.
      </p>

      <div className="mt-6">
        {check ? (
          <StatusBanner
            check={check}
            refreshing={refreshing}
            onRefresh={() => {
              runCheck();
              loadIncidents();
            }}
          />
        ) : (
          <div className="border border-border bg-muted rounded-xl p-6 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
            Checking…
          </div>
        )}
      </div>

      <ComponentList components={check?.components} />
      <IncidentList incidents={incidents} />

      <p className="mt-8 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        Updates are posted by the FlashFlow team · Refreshes automatically every minute
      </p>
    </div>
  );
}