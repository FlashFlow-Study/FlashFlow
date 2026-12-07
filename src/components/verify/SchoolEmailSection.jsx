import React, { useEffect, useState } from "react";
import { Loader2, Mail, Send, ShieldCheck } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { isFreeMailDomain, isValidEmail } from "@/lib/schoolEmail";

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/**
 * School email proof for teacher accounts. The code is emailed to the address
 * the caller types; nothing secret is ever returned to the browser.
 */
export default function SchoolEmailSection({
  schoolEmail,
  setSchoolEmail,
  verified,
  onVerified,
  onCodeSent,
  onDomainNotListed,
}) {
  const [code, setCode] = useState("");
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const email = (schoolEmail || "").trim();
  const personalAddress = isFreeMailDomain(email);

  if (verified) {
    return (
      <section className="mt-6 p-6 border border-positive/40 bg-positive/5 rounded-md flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-positive shrink-0 mt-0.5" />
        <div className="min-w-0">
          <h2 className="font-display text-2xl text-foreground">School email verified</h2>
          <p className="mt-1 font-mono text-sm text-positive break-all">{verified.email}</p>
          <p className="mt-1 font-body text-sm text-muted-foreground">
            Confirmed on {formatDate(verified.at)}. An administrator can see this with your request.
          </p>
        </div>
      </section>
    );
  }

  const send = async () => {
    setSending(true);
    setError("");
    setMessage("");
    try {
      const res = await base44.functions.invoke("sendSchoolVerifyCode", { school_email: email });
      const wait = res.data?.retryAfter;
      setSent(true);
      setCooldown(typeof wait === "number" ? wait : 60);
      setMessage(
        `Code sent to ${email.toLowerCase()}. It can take a minute to arrive — check your spam folder too. Enter the 6 digit code below within 15 minutes.`
      );
      if (onCodeSent) onCodeSent();
    } catch (e) {
      const data = e.response?.data;
      if (data?.code === "domain_not_listed") {
        setError("");
        if (onDomainNotListed) onDomainNotListed(data.domain || email.split("@")[1] || "");
      } else {
        setError(data?.error || "We could not send the code just now. Please try again in a minute.");
      }
      if (typeof data?.retryAfter === "number") setCooldown(data.retryAfter);
    } finally {
      setSending(false);
    }
  };

  const verify = async () => {
    setVerifying(true);
    setError("");
    setMessage("");
    try {
      const res = await base44.functions.invoke("confirmSchoolVerifyCode", {
        school_email: email,
        code: code.trim(),
      });
      if (res.data?.verified) {
        setCode("");
        setSent(false);
        onVerified({
          email: res.data.school_email || email.toLowerCase(),
          at: res.data.verified_at,
        });
      }
    } catch (e) {
      const data = e.response?.data;
      setError(data?.error || "That code is not right. Check the email and try again.");
    } finally {
      setVerifying(false);
    }
  };

  const canSend = isValidEmail(email) && !personalAddress && cooldown === 0 && !sending;
  const canVerify = /^\d{6}$/.test(code.trim()) && !verifying;

  return (
    <section className="mt-6 p-6 border border-slate-200 bg-card rounded-md">
      <div className="flex items-center gap-3">
        <span className="w-9 h-9 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
          <Mail className="w-4 h-4 text-primary" />
        </span>
        <h2 className="font-display text-2xl text-foreground">School email</h2>
      </div>
      <p className="mt-3 font-body text-sm text-muted-foreground max-w-xl">
        Teacher accounts need to prove they can receive mail at a school address. We'll email a 6 digit code — it can
        take a minute to arrive, so check your spam folder if you don't see it.
      </p>

      <div className="mt-5 max-w-md">
        <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          School email address
        </label>
        <input
          type="email"
          value={schoolEmail}
          onChange={(e) => setSchoolEmail(e.target.value.slice(0, 120))}
          placeholder="you@yourschool.org"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          className="mt-1.5 w-full px-4 py-2.5 bg-background border border-slate-200 font-body text-sm focus:outline-none focus:border-primary rounded-md"
        />
        {personalAddress ? (
          <p className="mt-1.5 font-body text-xs text-destructive">
            That is a personal email address. Use the school address you want verified.
          </p>
        ) : (
          <p className="mt-1.5 font-body text-xs text-muted-foreground">
            Use your school address, such as name@school.sch.uk, name@university.ac.uk or your school's own domain.
          </p>
        )}
        <button
          type="button"
          onClick={send}
          disabled={!canSend}
          className="mt-2.5 inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest disabled:opacity-40 hover:opacity-90 transition-opacity rounded-md"
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          {cooldown > 0 ? `Send again in ${cooldown}s` : sent ? "Send a new code" : "Send code"}
        </button>
      </div>

      {message && <p className="mt-3 font-body text-sm text-positive">{message}</p>}
      {error && <p className="mt-3 font-body text-sm text-destructive">{error}</p>}

      <div className="mt-6 max-w-md">
        <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          6 digit code
        </label>
        <div className="mt-1.5 flex gap-2">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            maxLength={6}
            placeholder="000000"
            autoComplete="one-time-code"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            className="w-40 px-4 py-2.5 bg-background border border-slate-200 font-mono text-lg tracking-[0.4em] text-center focus:outline-none focus:border-primary rounded-md"
          />
          <button
            type="button"
            onClick={verify}
            disabled={!canVerify}
            className="inline-flex items-center gap-2 px-5 py-2.5 border border-slate-200 font-mono text-xs uppercase tracking-widest disabled:opacity-40 hover:border-primary transition-colors rounded-md"
          >
            {verifying ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Verify code
          </button>
        </div>
        <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          Codes expire after 15 minutes · 3 codes an hour · 60 second wait between sends
        </p>
      </div>
    </section>
  );
}