import React, { useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { KeyRound, Loader2, CheckCircle2 } from "lucide-react";
import { base44 } from "@/api/base44Client";

export default function Join() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [code, setCode] = useState((params.get("code") || "").toUpperCase());
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);

  const join = async () => {
    setError("");
    const value = code.trim().toUpperCase();
    if (!value) {
      setError("Enter a join code.");
      return;
    }
    setJoining(true);
    try {
      // Groups first: a group code joins the group and opens its page.
      const groupRes = await base44.functions
        .invoke("studyGroup", { action: "join", code: value })
        .catch((e) => ({ data: e?.response?.data || {} }));
      const groupData = groupRes?.data || {};
      if (groupData.group) {
        navigate(`/group/${groupData.group.id}`);
        return;
      }
      if (groupData.error && !groupData.not_group) {
        setError(groupData.error);
        return;
      }

      // Not a group — join it as a class.
      const res = await base44.functions.invoke("joinClassroom", { join_code: value });
      const data = res?.data || {};
      if (data.error) {
        setError(data.error);
        return;
      }
      if (!data.classroom) {
        setError("Couldn't join with that code.");
        return;
      }
      setSuccess(data.classroom);
    } catch (e) {
      setError(e?.response?.data?.error || e?.data?.error || "Couldn't join with that code.");
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 md:px-8 py-12 md:py-20">
      <Link to="/" className="font-mono text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground">
        ← Back
      </Link>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="mt-8"
      >
        <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mb-5">
          <KeyRound className="w-7 h-7 text-primary" />
        </div>
        <h1 className="font-display text-4xl text-foreground tracking-tight">Join a class or group</h1>
        <p className="mt-2 font-body text-sm text-muted-foreground">
          Enter the code from your teacher or your study group.
        </p>

        {success ? (
          <div className="mt-8 p-6 border border-positive/30 bg-positive/5 rounded-md text-center">
            <CheckCircle2 className="w-10 h-10 text-positive mx-auto mb-3" />
            <p className="font-display text-xl text-foreground">
              Joined {success.name || "classroom"}!
            </p>
            <p className="mt-2 font-body text-sm text-muted-foreground">
              You can now study the decks from this class.
            </p>
            <div className="mt-6 flex flex-col gap-2">
              <button
                onClick={() => navigate("/")}
                className="px-5 py-3 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest hover:opacity-90 transition-opacity rounded-md"
              >
                Go to my decks
              </button>
              <button
                onClick={() => {
                  setSuccess(null);
                  setCode("");
                }}
                className="px-5 py-3 border border-border font-mono text-xs uppercase tracking-widest hover:border-primary transition-colors rounded-md"
              >
                Join another
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-8">
            <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Class or group code
            </label>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === "Enter" && join()}
              placeholder="e.g. AB3XK9"
              maxLength={10}
              className="w-full mt-2 px-4 py-4 bg-card border border-border font-mono text-2xl tracking-[0.3em] text-center uppercase focus:outline-none focus:border-primary rounded-md"
            />
            <button
              onClick={join}
              disabled={joining}
              className="mt-5 w-full px-6 py-3.5 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest disabled:opacity-40 hover:opacity-90 transition-opacity rounded-md"
            >
              {joining ? <Loader2 className="w-4 h-4 animate-spin inline mr-2" /> : null}
              {joining ? "Joining…" : "Join"}
            </button>
            {error && <p className="mt-4 font-body text-sm text-destructive">{error}</p>}
          </div>
        )}
      </motion.div>
    </div>
  );
}