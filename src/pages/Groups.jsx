import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, KeyRound, UsersRound, Loader2 } from "lucide-react";
import { groupAction, groupError } from "@/lib/studyGroups";
import GroupCard from "@/components/groups/GroupCard";
import CreateGroupDialog from "@/components/groups/CreateGroupDialog";

export default function Groups() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);

  const load = async () => {
    try {
      const data = await groupAction("list");
      setGroups(data.groups || []);
      setError("");
    } catch (e) {
      setError(groupError(e, "Couldn't load your groups."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-8 py-8 md:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl md:text-5xl font-bold text-foreground tracking-tight">Study groups</h1>
          <p className="mt-1 font-mono text-xs uppercase tracking-widest text-muted-foreground">
            Revise together
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setCreating(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest hover:opacity-90 transition-opacity rounded-md"
          >
            <Plus className="w-4 h-4" /> Create a group
          </button>
          <Link
            to="/join"
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-border font-mono text-xs uppercase tracking-widest hover:border-primary transition-colors rounded-md"
          >
            <KeyRound className="w-4 h-4" /> Join with a code
          </Link>
        </div>
      </div>

      <p className="mt-4 max-w-2xl font-body text-sm text-muted-foreground">
        Groups are run by their members. Anyone in a group can share a set with it, and nothing is
        assigned — pick a set when you want to study.
      </p>

      {loading ? (
        <div className="py-16 text-center font-mono text-xs uppercase tracking-widest text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin mx-auto mb-3" />
          Loading…
        </div>
      ) : error ? (
        <p className="mt-8 font-body text-sm text-destructive">{error}</p>
      ) : groups.length === 0 ? (
        <div className="mt-8 py-14 px-6 border border-dashed border-border rounded-md text-center">
          <UsersRound className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
          <p className="font-body text-sm text-muted-foreground">
            You're not in any study groups yet. Create one, or join with a code from a friend.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {groups.map((group, i) => (
            <GroupCard key={group.id} group={group} index={i} />
          ))}
        </div>
      )}

      <CreateGroupDialog open={creating} onOpenChange={setCreating} onCreated={load} />
    </div>
  );
}