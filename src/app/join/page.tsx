"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import { unlockAudio } from "@/lib/audio";
import { getOrCreateDeviceId, savePlayerSession } from "@/lib/session";
import { getGameStore } from "@/lib/store";

function JoinForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCode = (searchParams.get("code") || "").toUpperCase().slice(0, 4);

  const [teamCode, setTeamCode] = useState(initialCode);
  const [nickname, setNickname] = useState("");
  const [rejoin, setRejoin] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    unlockAudio();
    if (!nickname.trim() || teamCode.trim().length < 4 || busy) return;

    setBusy(true);
    setError(null);
    try {
      const store = getGameStore();
      const deviceId = getOrCreateDeviceId();
      const session = await store.joinTeam({
        teamCode: teamCode.trim().toUpperCase(),
        nickname: nickname.trim(),
        deviceId,
        rejoin,
      });
      savePlayerSession(session);
      router.push("/play");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join team.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-[24px] border border-white/10 bg-[#141821] p-6 shadow-2xl">
      <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[#E5B85B]">
        <Sparkles className="h-3.5 w-3.5" />
        Team Invite &amp; Rejoin
      </div>
      <h1 className="mb-2 text-2xl font-bold tracking-tight">
        Join Your Team
      </h1>
      <p className="mb-6 text-sm leading-relaxed text-[#98A2B3]">
        Enter your team&apos;s 4-letter code and your nickname to sync up in real
        time.
      </p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="join-code"
            className="text-xs font-semibold uppercase tracking-wider text-[#98A2B3]"
          >
            Team Code
          </label>
          <input
            id="join-code"
            type="text"
            required
            maxLength={4}
            autoCapitalize="characters"
            autoComplete="off"
            value={teamCode}
            onChange={(e) =>
              setTeamCode(
                e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
              )
            }
            placeholder="STAR"
            className="font-mono-tabular h-14 w-full rounded-2xl border border-white/12 bg-[#1B202C] px-4 text-center text-xl font-bold tracking-[0.25em] text-[#F5F7FA] placeholder:text-[#667085] focus:border-[#E5B85B] focus:outline-none focus:ring-4 focus:ring-[#E5B85B]/15"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="join-nick"
            className="text-xs font-semibold uppercase tracking-wider text-[#98A2B3]"
          >
            Your Nickname
          </label>
          <input
            id="join-nick"
            type="text"
            required
            maxLength={24}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="e.g. Alex"
            className="h-14 w-full rounded-2xl border border-white/12 bg-[#1B202C] px-4 text-base text-[#F5F7FA] placeholder:text-[#667085] focus:border-[#E5B85B] focus:outline-none focus:ring-4 focus:ring-[#E5B85B]/15"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#98A2B3]">
          <input
            type="checkbox"
            checked={rejoin}
            onChange={(e) => setRejoin(e.target.checked)}
            className="h-4 w-4 rounded border-white/20 bg-[#1B202C] accent-[#E5B85B]"
          />
          Restore my session if I&apos;m already on this team
        </label>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-3.5 py-2.5 text-sm text-[#FCA5A5]"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={busy || !nickname.trim() || teamCode.length < 4}
          className="btn-gold mt-1 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl text-base font-bold transition"
        >
          {busy ? "Joining..." : "Join Team"}
          <ArrowRight className="h-5 w-5" />
        </button>
      </form>
    </section>
  );
}

export default function JoinPage() {
  return (
    <main className="safe-top safe-bottom mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-6 pt-6">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#98A2B3] hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to lobby
      </Link>
      <Suspense
        fallback={
          <div className="rounded-[24px] border border-white/10 bg-[#141821] p-6 text-sm text-[#98A2B3]">
            Loading team invite...
          </div>
        }
      >
        <JoinForm />
      </Suspense>
    </main>
  );
}
