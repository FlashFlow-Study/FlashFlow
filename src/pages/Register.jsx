import React, { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserPlus, Mail, Lock, Loader2 } from "lucide-react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import AuthLayout from "@/components/AuthLayout";
import GoogleIcon from "@/components/GoogleIcon";
import TurnstileGate from "@/components/TurnstileGate";
import { toast } from "@/components/ui/use-toast";
import { safeReturnTo } from "@/lib/authReturnTo";
import { useSeo } from "@/lib/useSeo";

const POLICY_VERSION = "2026-11-09";

export default function Register() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showOtp, setShowOtp] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [token, setToken] = useState("");
  const [gateStatus, setGateStatus] = useState("loading");
  const gateRef = useRef(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const googleReturn = new URLSearchParams(window.location.search).get("google") === "1";
  useSeo(
    "Create Your Free FlashFlow Account — Start Studying Smarter",
    "Create a free FlashFlow account to build custom flashcard decks, run focused study sessions, and learn faster with spaced repetition and active recall."
  );

  // Both boxes must be ticked before an account can be created.
  const acceptedPolicies = acceptedTerms && acceptedPrivacy;

  // Record policy acceptance on the account. A failure is logged only — it must
  // never stand between someone and their new account.
  const recordAcceptance = async () => {
    const at = new Date().toISOString();
    try {
      await base44.auth.updateMe({
        terms_accepted_at: at,
        privacy_accepted_at: at,
        policy_version: POLICY_VERSION,
      });
    } catch (err) {
      console.error("Could not record policy acceptance", err);
    }
  };

  // Google sign-up comes back here with ?google=1, so the acceptance is written
  // once a session exists, then the person continues where they were headed.
  useEffect(() => {
    if (!googleReturn) return;
    (async () => {
      await recordAcceptance();
      window.location.replace(safeReturnTo());
    })();
  }, [googleReturn]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!acceptedPolicies) {
      setError("Tick both boxes to continue.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    // The gate only stands down when the widget itself could not load.
    const checkRequired = gateStatus !== "failed";
    if (checkRequired && !token) {
      setError("Complete the check above to continue.");
      return;
    }
    setLoading(true);
    try {
      if (checkRequired) {
        try {
          await base44.functions.invoke("verifyTurnstile", { token, action: "register" });
        } catch (err) {
          setError(err?.response?.data?.error || "Security check failed. Please try again.");
          gateRef.current?.reset();
          setToken("");
          return;
        }
      }
      await base44.auth.register({ email, password });
      setShowOtp(true);
    } catch (err) {
      setError(err.message || "Registration failed");
      // Tokens are single-use — collect a fresh one for the next attempt.
      gateRef.current?.reset();
      setToken("");
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    setError("");
    setLoading(true);
    try {
      const result = await base44.auth.verifyOtp({ email, otpCode });
      if (result?.access_token) {
        base44.auth.setToken(result.access_token);
      }
      await recordAcceptance();
      window.location.href = safeReturnTo();
    } catch (err) {
      setError(err.message || "Invalid verification code");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError("");
    try {
      await base44.auth.resendOtp(email);
      toast({
        title: "Code sent",
        description: "Check your email for the new code.",
      });
    } catch (err) {
      setError(err.message || "Failed to resend code");
    }
  };

  const handleGoogle = () => {
    // Return through this page so the acceptance is recorded after the sign-up.
    const params = new URLSearchParams({ google: "1", returnTo: safeReturnTo() });
    base44.auth.loginWithProvider("google", `/register?${params.toString()}`);
  };

  if (showOtp) {
    return (
      <AuthLayout
        icon={Mail}
        title="Verify your email"
        subtitle={`We sent a code to ${email}`}
      >
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
            {error}
          </div>
        )}
        <div className="flex justify-center mb-6">
          <InputOTP
            maxLength={6}
            value={otpCode}
            onChange={setOtpCode}
            autoFocus
            autoComplete="one-time-code"
          >
            <InputOTPGroup>
              <InputOTPSlot index={0} />
              <InputOTPSlot index={1} />
              <InputOTPSlot index={2} />
              <InputOTPSlot index={3} />
              <InputOTPSlot index={4} />
              <InputOTPSlot index={5} />
            </InputOTPGroup>
          </InputOTP>
        </div>
        <Button
          className="w-full h-12 font-medium"
          onClick={handleVerify}
          disabled={loading || otpCode.length < 6}
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Verifying...
            </>
          ) : (
            "Verify"
          )}
        </Button>
        <p className="text-center text-sm text-muted-foreground mt-4">
          Didn't receive the code?{" "}
          <button onClick={handleResend} className="text-primary font-medium hover:underline">
            Resend
          </button>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      icon={UserPlus}
      title="Create your account"
      subtitle="Sign up to get started"
      footer={
        <>
          Already have an account?{" "}
          <Link
            to={"/login" + (safeReturnTo() !== "/" ? "?returnTo=" + encodeURIComponent(safeReturnTo()) : "")}
            className="text-primary font-medium hover:underline"
          >
            Log in
          </Link>
        </>
      }
    >
      <Button
        variant="outline"
        className="w-full h-12 text-sm font-medium mb-3"
        onClick={handleGoogle}
      >
        <GoogleIcon className="w-5 h-5 mr-2" />
        Continue with Google
      </Button>

      <p className="mb-2 text-center font-body text-xs leading-relaxed text-muted-foreground">
        By continuing with Google you agree to our{" "}
        <a
          href="/terms"
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary font-medium hover:underline"
        >
          Terms of Service
        </a>{" "}
        and{" "}
        <a
          href="/privacy"
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary font-medium hover:underline"
        >
          Privacy Policy
        </a>
        .
      </p>

      <p className="mb-6 text-center font-body text-xs leading-relaxed text-muted-foreground">
        Already have an account with this email? Sign in the way you first created it, email and password or Google.
      </p>

      <div className="relative mb-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-card px-3 text-muted-foreground">or</span>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              autoFocus
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm">Confirm Password</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="confirm"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <div className="space-y-1">
          <TurnstileGate
            ref={gateRef}
            action="register"
            onToken={setToken}
            onStatus={setGateStatus}
          />
          {gateStatus !== "failed" && !token && (
            <p className="text-xs text-muted-foreground">Complete the check above to continue.</p>
          )}
        </div>
        <div className="space-y-1 pt-1">
          <label className="flex items-start gap-3 py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 w-4 h-4 shrink-0 accent-[hsl(var(--primary))]"
            />
            <span className="font-body text-sm leading-snug text-muted-foreground">
              I agree to the{" "}
              <a
                href="/terms"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary font-medium hover:underline"
              >
                Terms of Service
              </a>
            </span>
          </label>
          <label className="flex items-start gap-3 py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={acceptedPrivacy}
              onChange={(e) => setAcceptedPrivacy(e.target.checked)}
              className="mt-0.5 w-4 h-4 shrink-0 accent-[hsl(var(--primary))]"
            />
            <span className="font-body text-sm leading-snug text-muted-foreground">
              I have read the{" "}
              <a
                href="/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary font-medium hover:underline"
              >
                Privacy Policy
              </a>
            </span>
          </label>
          {!acceptedPolicies && (
            <p className="text-xs text-muted-foreground">Tick both boxes to continue.</p>
          )}
        </div>
        <Button
          type="submit"
          className="w-full h-12 font-medium"
          disabled={loading || !acceptedPolicies || (gateStatus !== "failed" && !token)}
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Creating account...
            </>
          ) : (
            "Create account"
          )}
        </Button>
      </form>
    </AuthLayout>
  );
}