import React, { useState, useRef } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LogIn, Mail, Lock, Loader2, Info } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import GoogleIcon from "@/components/GoogleIcon";
import TurnstileGate from "@/components/TurnstileGate";
import { safeReturnTo } from "@/lib/authReturnTo";
import { useSeo } from "@/lib/useSeo";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [token, setToken] = useState("");
  const [gateStatus, setGateStatus] = useState("loading");
  const gateRef = useRef(null);
  // Set when the duplicate-account guard sent someone here from a second account.
  const [duplicateNotice, setDuplicateNotice] = useState(
    new URLSearchParams(window.location.search).get("reason") === "duplicate_account"
  );
  // Post-login destination (e.g. the MCP OAuth consent page sends users here
  // with returnTo so the grant flow can resume). Same-origin paths only.
  const returnTo = safeReturnTo();
  useSeo(
    "Log in to FlashFlow — Continue Your Study Sessions",
    "Sign in to FlashFlow to resume your custom flashcard decks, track study progress, and keep learning with spaced repetition."
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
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
          await base44.functions.invoke("verifyTurnstile", { token, action: "login" });
        } catch (err) {
          setError(err?.response?.data?.error || "Security check failed. Please try again.");
          gateRef.current?.reset();
          setToken("");
          return;
        }
      }
      await base44.auth.loginViaEmailPassword(email, password);
      setDuplicateNotice(false);
      window.location.href = returnTo;
    } catch (err) {
      setError(err.message || "Invalid email or password");
      // Tokens are single-use — collect a fresh one for the next attempt.
      gateRef.current?.reset();
      setToken("");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = () => {
    base44.auth.loginWithProvider("google", returnTo);
  };

  return (
    <AuthLayout
      icon={LogIn}
      title="Welcome back"
      subtitle="Log in to your account"
      footer={
        <>
          Don't have an account?{" "}
          <Link
            to={"/register" + (returnTo !== "/" ? "?returnTo=" + encodeURIComponent(returnTo) : "")}
            className="text-primary font-medium hover:underline"
          >
            Create one
          </Link>
        </>
      }
    >
      {duplicateNotice && (
        <div className="mb-5 p-4 rounded-lg border border-primary/30 bg-primary/5">
          <div className="flex items-start gap-3">
            <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="font-body text-sm leading-relaxed text-foreground">
                There is already a FlashFlow account for this email. Please sign in with the email and password you
                originally used, or reset your password if you have forgotten it.
              </p>
              <Link
                to="/forgot-password"
                className="mt-2 inline-block text-sm text-primary font-medium hover:underline"
              >
                Reset password
              </Link>
            </div>
          </div>
        </div>
      )}

      <Button
        variant="outline"
        className="w-full h-12 text-sm font-medium mb-3"
        onClick={handleGoogle}
      >
        <GoogleIcon className="w-5 h-5 mr-2" />
        Continue with Google
      </Button>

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
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link to="/forgot-password" className="text-xs text-primary hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <div className="space-y-1">
          <TurnstileGate
            ref={gateRef}
            action="login"
            onToken={setToken}
            onStatus={setGateStatus}
          />
          {gateStatus !== "failed" && !token && (
            <p className="text-xs text-muted-foreground">Complete the check above to continue.</p>
          )}
        </div>
        <Button
          type="submit"
          className="w-full h-12 font-medium"
          disabled={loading || (gateStatus !== "failed" && !token)}
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Logging in...
            </>
          ) : (
            "Log in"
          )}
        </Button>
      </form>
    </AuthLayout>
  );
}