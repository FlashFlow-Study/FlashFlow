import React, { useState, useEffect } from "react";
import {
  Loader2, ShieldCheck, BadgeCheck, User as UserIcon, Check, X,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useSeo } from "@/lib/useSeo";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import VerificationRequestItem from "@/components/admin/VerificationRequestItem";
import SchoolDomainRequests from "@/components/admin/SchoolDomainRequests";
import Forbidden from "@/pages/Forbidden";

export default function AdminVerify() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [users, setUsers] = useState([]);
  const [records, setRecords] = useState({});
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [toggling, setToggling] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [actionError, setActionError] = useState("");
  const [search, setSearch] = useState("");
  const [requests, setRequests] = useState([]);
  const [notes, setNotes] = useState({});
  const [busyReq, setBusyReq] = useState(null);

  useSeo(
    "Verify Users — Admin | FlashFlow",
    "Admin panel to grant verified status to FlashFlow users."
  );

  const load = async () => {
    setSyncing(true);
    try {
      const allUsers = await base44.entities.User.list("-created_date", 500);
      const recs = await base44.entities.Verification.list("-updated_date", 500);
      const byUid = {};
      recs.forEach((r) => { byUid[r.user_id] = r; });

      // Sync: create missing records and keep role/email/name accurate.
      const toCreate = [];
      const updates = [];
      allUsers.forEach((u) => {
        const name = u.full_name || "";
        const r = byUid[u.id];
        const verifiedForAdmin = u.role === "admin";
        if (!r) {
          toCreate.push({
            user_id: u.id,
            full_name: name,
            email: u.email || "",
            role: u.role || "user",
            is_verified: verifiedForAdmin,
          });
        } else if (
          r.role !== (u.role || "user") ||
          r.email !== (u.email || "") ||
          r.full_name !== name ||
          (verifiedForAdmin && !r.is_verified)
        ) {
          updates.push({
            id: r.id,
            full_name: name,
            email: u.email || "",
            role: u.role || "user",
            ...(verifiedForAdmin ? { is_verified: true } : {}),
          });
        }
      });
      if (toCreate.length) await base44.entities.Verification.bulkCreate(toCreate);
      if (updates.length) await base44.entities.Verification.bulkUpdate(updates);

      const fresh = await base44.entities.Verification.list("-updated_date", 500);
      const map = {};
      fresh.forEach((r) => { map[r.user_id] = r; });

      // Mirror verification state into the public CreatorBadge records so
      // badges render for everyone without exposing names/emails.
      const existingBadges = await base44.entities.CreatorBadge.list("-updated_date", 500).catch(() => []);
      const badgeByUid = {};
      existingBadges.forEach((b) => { badgeByUid[b.user_id] = b; });
      const badgeCreate = [];
      const badgeUpdate = [];
      allUsers.forEach((u) => {
        const r = map[u.id];
        const isVerified = u.role === "admin" ? true : !!r?.is_verified;
        const isAdmin = u.role === "admin";
        const b = badgeByUid[u.id];
        if (!b) {
          badgeCreate.push({ user_id: u.id, is_verified: isVerified, is_admin: isAdmin });
        } else if (b.is_verified !== isVerified || b.is_admin !== isAdmin) {
          badgeUpdate.push({ id: b.id, is_verified: isVerified, is_admin: isAdmin });
        }
      });
      if (badgeCreate.length) await base44.entities.CreatorBadge.bulkCreate(badgeCreate).catch(() => {});
      if (badgeUpdate.length) await base44.entities.CreatorBadge.bulkUpdate(badgeUpdate).catch(() => {});

      const reqPage = await base44.entities.VerificationRequest
        .filter({ status: "pending" }, { sort: "-created_date", limit: 100 })
        .catch(() => ({ items: [] }));
      setRequests(reqPage.items || []);

      setUsers(allUsers);
      setRecords(map);
    } catch {
      /* ignore */
    } finally {
      setSyncing(false);
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    load();
  }, [isAdmin]);

  // Verifying first asks the server which checklist items fail, so the
  // confirmation dialog can name them and call the change what it is: an
  // override. The checklist never blocks an admin.
  const askToggle = async (u) => {
    if (u.role === "admin" || u.id === user?.id) return;
    const r = records[u.id];
    if (!r) return;
    setActionError("");
    const next = r.is_verified !== true;
    if (!next) {
      setConfirm({ user: u, next, failing: [] });
      return;
    }
    setToggling(u.id);
    try {
      const res = await base44.functions.invoke("setVerification", {
        user_id: u.id,
        verified: true,
        dry_run: true,
      });
      setConfirm({ user: u, next, failing: res.data?.failing || [] });
    } catch (e) {
      setActionError(e?.response?.data?.error || "Couldn't check this account.");
    } finally {
      setToggling(null);
    }
  };

  // The write goes through a backend function that re-reads the stored record
  // and records who made the change, when, and whether it overrode the
  // checklist. A failing checklist never blocks an admin.
  const applyToggle = async () => {
    if (!confirm) return;
    const { user: u, next, failing } = confirm;
    setToggling(u.id);
    setActionError("");
    try {
      const res = await base44.functions.invoke("setVerification", {
        user_id: u.id,
        verified: next,
        override: (failing?.length || 0) > 0,
      });
      const isVerified = res.data?.is_verified === next;
      setRecords((prev) => ({ ...prev, [u.id]: { ...(prev[u.id] || {}), is_verified: isVerified } }));
      setConfirm(null);
    } catch (e) {
      setActionError(e?.response?.data?.error || "Couldn't change verification for this account.");
      setConfirm(null);
    } finally {
      setToggling(null);
    }
  };

  const confirmName =
    confirm?.user?.display_name ||
    confirm?.user?.full_name ||
    confirm?.user?.email ||
    "this account";

  const today = () => new Date().toISOString().slice(0, 10);

  const approveRequest = async (req) => {
    setBusyReq(req.id);
    setActionError("");
    try {
      // Same path as the users list. A failing item asks for an explicit
      // override, which the admin's Approve click already is.
      try {
        await base44.functions.invoke("setVerification", { user_id: req.user_id, verified: true });
      } catch (e) {
        if (!e?.response?.data?.requires_override) throw e;
        await base44.functions.invoke("setVerification", {
          user_id: req.user_id,
          verified: true,
          override: true,
        });
      }
      await base44.entities.VerificationRequest.update(req.id, {
        status: "approved",
        reviewed_date: today(),
        reviewed_by: user?.id || "",
      });
      setRequests((prev) => prev.filter((r) => r.id !== req.id));
      setRecords((prev) => ({ ...prev, [req.user_id]: { ...(prev[req.user_id] || {}), is_verified: true } }));
    } catch (e) {
      setActionError(e?.response?.data?.error || "Couldn't approve this request.");
    } finally {
      setBusyReq(null);
    }
  };

  const rejectRequest = async (req) => {
    setBusyReq(req.id);
    try {
      await base44.entities.VerificationRequest.update(req.id, {
        status: "rejected",
        admin_note: notes[req.id] || "",
        reviewed_date: today(),
        reviewed_by: user?.id || "",
      });
      setRequests((prev) => prev.filter((r) => r.id !== req.id));
    } catch {
      /* ignore */
    } finally {
      setBusyReq(null);
    }
  };

  if (!isAdmin) return <Forbidden />;

  const filtered = users.filter((u) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      (u.full_name || "").toLowerCase().includes(q) ||
      (u.email || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-8 py-8 md:py-12">
      <h1 className="font-display text-4xl font-bold text-foreground tracking-tight">Verify users</h1>
      <p className="mt-2 font-body text-sm text-muted-foreground max-w-lg">
        Grant the verified badge to community members. Admins are verified automatically. An account
        with failing checks can still be verified by confirming an override.
      </p>

      <SchoolDomainRequests />

      <section className="mt-8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl text-foreground">Verification requests</h2>
          <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            {requests.length} pending
          </span>
        </div>
        <div className="mt-4 divide-y divide-border border border-border rounded-md">
          {requests.map((req) => (
            <VerificationRequestItem
              key={req.id}
              request={req}
              note={notes[req.id] || ""}
              onNoteChange={(val) => setNotes((prev) => ({ ...prev, [req.id]: val }))}
              onApprove={() => approveRequest(req)}
              onReject={() => rejectRequest(req)}
              busy={busyReq === req.id}
            />
          ))}
          {!requests.length && (
            <p className="p-6 text-center font-body text-sm text-muted-foreground">No pending requests.</p>
          )}
        </div>
      </section>

      <div className="mt-8 max-w-md">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or email…"
          className="w-full px-4 py-2.5 bg-card border border-border font-body text-sm focus:outline-none focus:border-primary rounded-md"
        />
      </div>

      {loading || syncing ? (
        <div className="py-16 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : (
        <div className="mt-6 divide-y divide-border border border-border rounded-md">
          {filtered.map((u) => {
            const r = records[u.id];
            const admin = u.role === "admin";
            const verified = admin || r?.is_verified === true;
            return (
              <div key={u.id} className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-full bg-secondary flex items-center justify-center shrink-0">
                    <UserIcon className="w-4 h-4 text-muted-foreground" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-body text-sm text-foreground truncate">{u.full_name || "Unnamed"}</p>
                    <p className="font-mono text-xs text-muted-foreground truncate">{u.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {admin ? (
                    <span className="inline-flex items-center gap-1 px-2 py-1 bg-indigo-500 text-white rounded-full font-mono text-[9px] uppercase tracking-widest">
                      <ShieldCheck className="w-2.5 h-2.5" /> Admin
                    </span>
                  ) : verified ? (
                    <span className="inline-flex items-center gap-1 px-2 py-1 border border-positive/40 text-positive rounded-full font-mono text-[9px] uppercase tracking-widest">
                      <BadgeCheck className="w-3 h-3" /> Verified
                    </span>
                  ) : (
                    <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Unverified</span>
                  )}
                  <button
                    onClick={() => askToggle(u)}
                    disabled={admin || u.id === user?.id || toggling === u.id}
                    title={u.id === user?.id ? "You can't change your own verification status" : undefined}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[10px] uppercase tracking-widest rounded-md transition-colors disabled:opacity-40 ${
                      verified
                        ? "border border-border hover:border-destructive hover:text-destructive"
                        : "bg-primary text-primary-foreground hover:opacity-90"
                    }`}
                  >
                    {toggling === u.id ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : verified ? (
                      <X className="w-3 h-3" />
                    ) : (
                      <Check className="w-3 h-3" />
                    )}
                    {verified ? "Revoke" : "Verify"}
                  </button>
                </div>
              </div>
            );
          })}
          {!filtered.length && (
            <p className="p-6 text-center font-body text-sm text-muted-foreground">No users match.</p>
          )}
        </div>
      )}

      {actionError && (
        <p className="mt-4 font-body text-sm text-destructive border border-destructive/30 bg-destructive/5 p-3 rounded-md">
          {actionError}
        </p>
      )}

      <AlertDialog open={!!confirm} onOpenChange={(open) => { if (!open) setConfirm(null); }}>
        <AlertDialogContent className="max-h-[85vh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {!confirm?.next
                ? "Revoke verification?"
                : confirm?.failing?.length
                  ? "Override and verify this account?"
                  : "Verify this account?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.next
                ? `Grant the verified badge to ${confirmName}.`
                : `Remove the verified badge from ${confirmName}.`}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {confirm?.next && confirm?.failing?.length > 0 && (
            <div className="border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/20 rounded-md p-3">
              <p className="font-mono text-[10px] uppercase tracking-widest text-amber-700 dark:text-amber-400">
                Override — {confirm.failing.length} failing{" "}
                {confirm.failing.length === 1 ? "check" : "checks"}
              </p>
              <ul className="mt-2 space-y-2">
                {confirm.failing.map((f) => (
                  <li key={f.key} className="font-body text-xs text-foreground">
                    <span className="text-destructive mr-1.5">✕</span>
                    {f.label}
                    {f.detail && (
                      <span className="block pl-5 text-muted-foreground">{f.detail}</span>
                    )}
                  </li>
                ))}
              </ul>
              <p className="mt-3 font-body text-xs text-muted-foreground">
                Verifying anyway is an override. It's recorded with your name, the time, and
                the checks that failed.
              </p>
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={applyToggle}
              className={confirm?.next ? "" : "bg-destructive text-destructive-foreground hover:opacity-90"}
            >
              {!confirm?.next
                ? "Revoke"
                : confirm?.failing?.length
                  ? "Override and verify"
                  : "Verify"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}