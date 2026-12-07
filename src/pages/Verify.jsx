import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BadgeCheck, Loader2, Clock, CheckCircle2, XCircle, FileText } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useSeo } from "@/lib/useSeo";
import VerificationChecklist from "@/components/verify/VerificationChecklist";
import VerificationRequestForm from "@/components/verify/VerificationRequestForm";
import SchoolEmailSection from "@/components/verify/SchoolEmailSection";
import SchoolDomainRequestPanel from "@/components/verify/SchoolDomainRequestPanel";
import VerificationBenefits from "@/components/verify/VerificationBenefits";
import {
  runVerificationChecks,
  withSelfCertification,
  resolveDeckEntries,
} from "@/lib/verificationChecks";

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function Verify() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [checks, setChecks] = useState([]);
  const [verified, setVerified] = useState(false);
  const [latest, setLatest] = useState(null);
  const [decks, setDecks] = useState([]);
  const [selfCertified, setSelfCertified] = useState(false);
  const [statement, setStatement] = useState("");
  const [highlights, setHighlights] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [representsSchool, setRepresentsSchool] = useState(false);
  const [schoolEmail, setSchoolEmail] = useState("");
  const [schoolVerified, setSchoolVerified] = useState(null);
  const [schoolAttempted, setSchoolAttempted] = useState(false);
  const [domainNotListed, setDomainNotListed] = useState("");

  useSeo(
    "Creator verification — FlashFlow",
    "See the FlashFlow creator verification checklist, check your progress live and request the verified badge for your flashcard decks."
  );

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    (async () => {
      try {
        const [badges, reqPage, myDecks] = await Promise.all([
          base44.entities.CreatorBadge.filter({ user_id: user.id }).catch(() => []),
          base44.entities.VerificationRequest
            .filter({ user_id: user.id }, { sort: "-created_date", limit: 1 })
            .catch(() => ({ items: [] })),
          base44.entities.Deck.filter({ created_by_id: user.id }).catch(() => []),
        ]);
        const results = await runVerificationChecks(user);
        if (cancelled) return;
        setVerified(badges[0]?.is_verified === true || user.role === "admin");
        setLatest(reqPage.items?.[0] || null);
        setDecks(myDecks);
        setChecks(results);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [user?.id]);

  // The school verification table is admin-only, so the verified state is read
  // through the backend rather than from the browser.
  useEffect(() => {
    if (!user?.id) return undefined;
    let cancelled = false;
    base44.functions
      .invoke("confirmSchoolVerifyCode", {})
      .then((res) => {
        if (cancelled || !res.data?.verified) return;
        setSchoolVerified({ email: res.data.school_email, at: res.data.verified_at });
        setSchoolEmail(res.data.school_email);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user?.id]);

  const isTeacher = user?.is_teacher === true;
  const showSchoolEmail = isTeacher || representsSchool;

  const orderedChecks = useMemo(() => {
    const base = withSelfCertification(checks, selfCertified);
    if (!showSchoolEmail) return base;
    const schoolCheck = {
      key: "school_email",
      label: "Your school email is verified",
      state: schoolVerified ? "pass" : schoolAttempted ? "fail" : "unknown",
      state_label: schoolVerified ? "Verified" : schoolAttempted ? "Not yet" : "Not started",
      detail: schoolVerified
        ? `${schoolVerified.email} · verified ${formatDate(schoolVerified.at)}`
        : "Verify your school email in the section below.",
    };
    return [schoolCheck, ...base];
  }, [checks, selfCertified, showSchoolEmail, schoolVerified, schoolAttempted]);

  // A failing display-name item blocks the request, not just the button.
  const profileBlocked = orderedChecks.some((c) => c.key === "profile" && c.state === "fail");

  const submit = async () => {
    setSubmitting(true);
    setError("");
    try {
      const res = await base44.functions.invoke("submitVerificationRequest", {
        statement: statement.trim().slice(0, 500),
        deck_ids: resolveDeckEntries(highlights, decks),
        accepted: selfCertified,
        school_email: showSchoolEmail ? (schoolVerified?.email || schoolEmail.trim().toLowerCase()) : "",
        represents_school: showSchoolEmail,
      });
      setLatest(res.data?.request || null);
      setStatement("");
      setHighlights("");
    } catch (e) {
      setError(e.response?.data?.error || "Couldn't submit your request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  const canRequest = !latest || latest.status === "rejected";

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-8 py-10 md:py-16">
      <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        Creator programme
      </span>
      <h1 className="mt-2 font-display text-3xl md:text-5xl font-bold text-foreground tracking-tight leading-[1.05]">
        Creator verification
      </h1>
      <p className="mt-4 font-body text-sm md:text-[15px] text-muted-foreground leading-relaxed max-w-2xl">
        Verified creators carry a badge beside their name on their decks and profile. Check the checklist below, then
        send a short request for a review.
      </p>

      {verified && (
        <section className="mt-8 p-6 border border-positive/40 bg-positive/5 rounded-md flex items-start gap-4">
          <BadgeCheck className="w-8 h-8 text-primary shrink-0" />
          <div>
            <p className="font-display text-xl text-foreground">Verified creator</p>
            <p className="mt-1 font-body text-sm text-muted-foreground">
              You're a verified creator — the badge shows next to your name on FlashFlow.
            </p>
          </div>
        </section>
      )}

      <VerificationBenefits />

      <section className="mt-8 p-6 border border-slate-200 bg-card rounded-md">
        <h2 className="font-display text-2xl text-foreground">Checklist</h2>
        <p className="mt-2 font-body text-sm text-muted-foreground">
          These checks are run live from your account and decks.
        </p>
        <VerificationChecklist checks={orderedChecks} />
      </section>

      {!isTeacher && !verified && (
        <label className="mt-6 p-4 border border-slate-200 bg-card rounded-md flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={representsSchool}
            onChange={(e) => setRepresentsSchool(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-[hsl(var(--primary))] shrink-0"
          />
          <span className="min-w-0">
            <span className="block font-body text-sm text-foreground">I represent a school or department</span>
            <span className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              You'll need a verified school email before submitting
            </span>
          </span>
        </label>
      )}

      {showSchoolEmail && (
        <SchoolEmailSection
          schoolEmail={schoolEmail}
          setSchoolEmail={setSchoolEmail}
          verified={schoolVerified}
          onVerified={(value) => {
            setSchoolVerified(value);
            setSchoolAttempted(true);
            setDomainNotListed("");
          }}
          onCodeSent={() => {
            setSchoolAttempted(true);
            setDomainNotListed("");
          }}
          onDomainNotListed={(value) => setDomainNotListed(value || "")}
        />
      )}

      {showSchoolEmail && !schoolVerified && domainNotListed && (
        <SchoolDomainRequestPanel domain={domainNotListed} />
      )}

      {!verified && latest?.status === "pending" && (
        <section className="mt-6 p-6 border border-blue-200 dark:border-blue-800 bg-card rounded-md">
          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-2xl text-foreground">Request pending review</h2>
              <p className="mt-1 font-body text-sm text-muted-foreground">
                Your request was submitted on {formatDate(latest.created_date)} and is waiting for an administrator.
              </p>
              {latest.statement && (
                <p className="mt-3 font-body text-sm text-foreground whitespace-pre-wrap">{latest.statement}</p>
              )}
            </div>
          </div>
        </section>
      )}

      {!verified && latest?.status === "approved" && (
        <section className="mt-6 p-6 border border-positive/40 bg-card rounded-md flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-positive shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-2xl text-foreground">Request approved</h2>
            <p className="mt-1 font-body text-sm text-muted-foreground">
              Your request was approved on {formatDate(latest.reviewed_date)}.
            </p>
          </div>
        </section>
      )}

      {!verified && latest?.status === "rejected" && (
        <section className="mt-6 p-6 border border-destructive/40 bg-card rounded-md flex items-start gap-3">
          <XCircle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-2xl text-foreground">Previous request not approved</h2>
            <p className="mt-1 font-body text-sm text-muted-foreground">
              Reviewed on {formatDate(latest.reviewed_date)}. You're welcome to work through the checklist and request
              again.
            </p>
            {latest.admin_note && (
              <p className="mt-3 font-body text-sm text-foreground border-l-2 border-destructive/40 pl-3">
                {latest.admin_note}
              </p>
            )}
          </div>
        </section>
      )}

      {!verified && canRequest && (
        <section className="mt-6 p-6 border border-slate-200 bg-card rounded-md">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4 text-primary" />
            </span>
            <h2 className="font-display text-2xl text-foreground">Request verification</h2>
          </div>
          <VerificationRequestForm
            statement={statement}
            setStatement={setStatement}
            highlights={highlights}
            setHighlights={setHighlights}
            selfCertified={selfCertified}
            setSelfCertified={setSelfCertified}
            onSubmit={submit}
            submitting={submitting}
            error={error}
            blockedReason={[
              profileBlocked
                ? "Fix your display name on your Account page before submitting your request."
                : "",
              showSchoolEmail && !schoolVerified
                ? "Verify your school email above before submitting your request."
                : "",
            ]
              .filter(Boolean)
              .join(" ")}
          />
        </section>
      )}

      <div className="mt-10 border-t border-slate-200 dark:border-slate-800 pt-6">
        <Link to="/account" className="font-mono text-xs uppercase tracking-widest text-primary hover:underline">
          ← Back to account
        </Link>
      </div>
    </div>
  );
}