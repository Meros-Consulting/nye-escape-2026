"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Lock, Mail, Sparkles } from "lucide-react";
import { LegalFooterLinks } from "@/components/legal/LegalPageLayout";
import { getSupabaseAuthBrowserClient } from "@/lib/supabase/auth-browser";

function HostLoginForm() {
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/admin";
  const urlError = searchParams.get("error");
  const blockedEmail = searchParams.get("email");
  const accountDeleted = searchParams.get("deleted") === "1";

  const [email, setEmail] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(() => {
    if (urlError === "not_invited") {
      return blockedEmail
        ? `${blockedEmail} is not on the host invite list yet.`
        : "Your account is not on the host invite list yet.";
    }
    if (urlError === "auth_failed") {
      return "Sign-in link expired or could not be verified. Please try again.";
    }
    return null;
  });

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || busy) return;
    if (!acceptedTerms) {
      setError("Please accept the Terms of Service and Privacy Policy first.");
      return;
    }
    setBusy(true);
    setError(null);
    setSent(false);
    try {
      const res = await fetch("/api/admin/auth/magic-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), next: nextPath }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setError(data.error || "Could not send sign-in link.");
        return;
      }
      setSent(true);
    } catch {
      setError("Network error while sending sign-in link.");
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!acceptedTerms) {
      setError("Please accept the Terms of Service and Privacy Policy first.");
      return;
    }
    const supabase = getSupabaseAuthBrowserClient();
    if (!supabase) {
      setError("Supabase Auth is not configured in this environment.");
      return;
    }
    setGoogleBusy(true);
    setError(null);
    try {
      const origin = window.location.origin;
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${origin}/admin/auth/callback?next=${encodeURIComponent(nextPath)}`,
        },
      });
      if (oauthErr) {
        setError(oauthErr.message || "Google sign-in failed.");
        setGoogleBusy(false);
      }
    } catch {
      setError("Could not start Google sign-in.");
      setGoogleBusy(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#98A2B3] hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Guest Join
        </Link>
      </div>

      <section className="rounded-[24px] border border-white/10 bg-[#141821] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[#E5B85B]">
            <Lock className="h-3.5 w-3.5" />
            Host Console
          </div>
          <span className="rounded-full border border-[#E5B85B]/30 bg-[#E5B85B]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#E5B85B]">
            Invite Only
          </span>
        </div>

        <h1 className="mb-1 text-2xl font-bold tracking-tight text-[#F5F7FA]">
          Host Sign In
        </h1>
        <p className="mb-6 text-sm leading-relaxed text-[#98A2B3]">
          Create escapes, upload room photos for AI puzzles, and run your live
          event. Guests never need an account.
        </p>

        {accountDeleted && (
          <div
            role="status"
            className="mb-5 rounded-2xl border border-[#34D399]/35 bg-[#34D399]/10 p-3.5 text-xs text-[#A7F3D0]"
          >
            <div className="mb-0.5 flex items-center gap-1.5 font-bold text-[#34D399]">
              <CheckCircle2 className="h-4 w-4" />
              Account deleted
            </div>
            Your Host account, hosted escapes, and uploaded room photos have
            been permanently removed.
          </div>
        )}

        <label className="mb-4 flex cursor-pointer items-start gap-2.5 rounded-2xl border border-white/10 bg-[#0C0E13] p-3 text-xs leading-relaxed text-[#98A2B3]">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => {
              setAcceptedTerms(e.target.checked);
              if (e.target.checked) setError(null);
            }}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-white/20 bg-[#1B202C] accent-[#E5B85B]"
          />
          <span>
            I agree to the{" "}
            <Link href="/terms" className="text-[#E5B85B] underline">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="text-[#E5B85B] underline">
              Privacy Policy
            </Link>
            , including host content &amp; physical safety responsibilities.
          </span>
        </label>

        <button
          type="button"
          onClick={() => void handleGoogleSignIn()}
          disabled={googleBusy || busy || !acceptedTerms}
          className="mb-4 flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl border border-white/15 bg-[#1B202C] text-sm font-semibold text-[#F5F7FA] transition hover:border-white/30 hover:bg-[#232938] disabled:opacity-60"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.5c-.2 1.2-1.4 3.6-5.5 3.6-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3 14.7 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.2-.2-1.7H12z"
            />
          </svg>
          {googleBusy ? "Redirecting to Google..." : "Continue with Google"}
        </button>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-white/10" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
            or magic link
          </span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        {sent ? (
          <div className="rounded-2xl border border-[#34D399]/35 bg-[#34D399]/10 p-4 text-sm text-[#A7F3D0]">
            <div className="mb-1 flex items-center gap-2 font-bold text-[#34D399]">
              <CheckCircle2 className="h-4 w-4" />
              Check your email
            </div>
            <p className="text-xs leading-relaxed text-[#D1FAE5]">
              We sent a one-click sign-in link to{" "}
              <span className="font-semibold">{email}</span>. Open it on this
              device to enter the Host Console.
            </p>
          </div>
        ) : (
          <form onSubmit={handleMagicLink} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="host-email"
                className="text-xs font-semibold uppercase tracking-wider text-[#98A2B3]"
              >
                Invited Host Email
              </label>
              <input
                id="host-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="host@example.com"
                className="h-12 w-full rounded-2xl border border-white/12 bg-[#1B202C] px-4 text-sm text-[#F5F7FA] placeholder:text-[#667085] focus:border-[#E5B85B] focus:outline-none focus:ring-4 focus:ring-[#E5B85B]/15"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-3.5 py-2.5 text-xs text-[#FCA5A5]"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy || !email.trim() || !acceptedTerms}
              className="btn-gold mt-1 flex h-12 items-center justify-center gap-2 rounded-2xl text-sm font-bold disabled:opacity-60"
            >
              <Mail className="h-4 w-4" />
              {busy ? "Sending link..." : "Send Magic Link"}
            </button>
          </form>
        )}

        <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-[11px] text-[#667085]">
          <Sparkles className="h-3 w-3 text-[#E5B85B]" />
          Only invited emails can sign in as hosts.
        </p>
      </section>

      <LegalFooterLinks className="mt-6" />
    </main>
  );
}

export default function HostLoginPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-dvh max-w-md items-center justify-center px-5 text-sm text-[#98A2B3]">
          Loading sign-in...
        </main>
      }
    >
      <HostLoginForm />
    </Suspense>
  );
}
