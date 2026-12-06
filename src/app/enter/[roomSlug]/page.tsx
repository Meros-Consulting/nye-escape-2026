"use client";

import { Suspense, use, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Compass, KeyRound } from "lucide-react";
import { playSound, unlockAudio } from "@/lib/audio";
import {
  getOrCreateDeviceId,
  loadPlayerSession,
  savePlayerSession,
} from "@/lib/session";
import { getGameStore } from "@/lib/store";
import type { PlayerSession } from "@/types/game";

function EnterRoomHandler({ roomSlug }: { roomSlug: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token =
    searchParams.get("k") ||
    searchParams.get("code") ||
    searchParams.get("pin") ||
    "";

  const [status, setStatus] = useState<
    "checking" | "needs-rejoin" | "unlocked" | "wrong-room" | "error"
  >("checking");
  const [message, setMessage] = useState("");
  const [roomName, setRoomName] = useState("");

  // Quick Rejoin form (handles iOS Safari vs Home-Screen PWA storage split)
  const [teamCode, setTeamCode] = useState("");
  const [nickname, setNickname] = useState("");
  const [busy, setBusy] = useState(false);

  const attemptUnlock = useCallback(
    async (session: PlayerSession) => {
      if (!token) {
        setStatus("error");
        setMessage("This doorway link is missing its entry code.");
        return;
      }
      try {
        const store = getGameStore();
        const res = await store.unlockRoom(session, token, roomSlug);
        if (res.ok) {
          playSound("unlock");
          setRoomName(res.roomName || roomSlug);
          setStatus("unlocked");
          window.setTimeout(() => router.replace("/play"), 900);
        } else if (res.wrongRoom) {
          playSound("wrong");
          setStatus("wrong-room");
          setMessage(
            res.message ||
              "This isn't your team's next assigned room yet.",
          );
        } else {
          setStatus("error");
          setMessage(res.message || "Could not unlock this room.");
        }
      } catch (err) {
        setStatus("error");
        setMessage(
          err instanceof Error ? err.message : "Could not unlock this room.",
        );
      }
    },
    [roomSlug, router, token],
  );

  useEffect(() => {
    const saved = loadPlayerSession();
    if (!saved) {
      setStatus("needs-rejoin");
      return;
    }
    void attemptUnlock(saved);
  }, [attemptUnlock]);

  const handleQuickRejoin = async (e: React.FormEvent) => {
    e.preventDefault();
    unlockAudio();
    if (teamCode.trim().length < 4 || !nickname.trim() || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const store = getGameStore();
      const deviceId = getOrCreateDeviceId();
      const session = await store.joinTeam({
        teamCode: teamCode.trim().toUpperCase(),
        nickname: nickname.trim(),
        deviceId,
        rejoin: true,
      });
      savePlayerSession(session);
      setStatus("checking");
      await attemptUnlock(session);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not restore team.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-[24px] border border-white/10 bg-[#141821] p-6 shadow-2xl">
      {status === "checking" && (
        <div className="py-10 text-center text-sm text-[#98A2B3]">
          Verifying doorway QR...
        </div>
      )}

      {status === "unlocked" && (
        <div className="flex flex-col items-center py-8 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#34D399]/15 text-[#34D399]">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h1 className="mb-1 text-2xl font-bold">{roomName} Unlocked!</h1>
          <p className="text-sm text-[#98A2B3]">Opening your clues...</p>
        </div>
      )}

      {status === "wrong-room" && (
        <div className="flex flex-col items-center py-4 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E5B85B]/35 bg-[#E5B85B]/15 text-[#E5B85B]">
            <Compass className="h-7 w-7" />
          </div>
          <p className="mb-1 text-xs font-bold uppercase tracking-widest text-[#E5B85B]">
            Different Doorway
          </p>
          <h1 className="mb-3 text-xl font-bold">Not This Room Yet</h1>
          <p className="mb-6 text-sm leading-relaxed text-slate-300">
            {message}
          </p>
          <Link
            href="/play"
            className="btn-gold flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-bold"
          >
            Back to Your Current Room
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      {status === "error" && (
        <div className="flex flex-col items-center py-4 text-center">
          <h1 className="mb-2 text-xl font-bold">Couldn&apos;t Unlock Room</h1>
          <p className="mb-6 text-sm text-[#FCA5A5]">{message}</p>
          <Link
            href="/play"
            className="btn-gold flex min-h-[52px] w-full items-center justify-center rounded-2xl text-sm font-bold"
          >
            Enter 4-Digit Code Instead
          </Link>
        </div>
      )}

      {status === "needs-rejoin" && (
        <div>
          <div className="mb-3 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#E5B85B]">
            <KeyRound className="h-3.5 w-3.5" />
            Quick Rejoin
          </div>
          <h1 className="mb-2 text-2xl font-bold tracking-tight">
            Connect Your Phone to Unlock
          </h1>
          <p className="mb-5 text-sm leading-relaxed text-[#98A2B3]">
            This browser doesn&apos;t have your team session yet (common when
            scanning from the camera app). Enter your 4-letter team code and
            nickname to pick up right where you left off.
          </p>

          <form onSubmit={handleQuickRejoin} className="flex flex-col gap-3.5">
            <input
              type="text"
              required
              maxLength={4}
              autoCapitalize="characters"
              value={teamCode}
              onChange={(e) =>
                setTeamCode(
                  e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                )
              }
              placeholder="4-letter team code (e.g. STAR)"
              className="font-mono-tabular h-14 w-full rounded-2xl border border-white/12 bg-[#1B202C] px-4 text-center text-lg font-bold tracking-[0.2em] text-[#F5F7FA] placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-[#667085]"
            />
            <input
              type="text"
              required
              maxLength={24}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Your nickname"
              className="h-14 w-full rounded-2xl border border-white/12 bg-[#1B202C] px-4 text-base text-[#F5F7FA] placeholder:text-[#667085]"
            />

            {message && (
              <p className="text-xs text-[#FCA5A5]">{message}</p>
            )}

            <button
              type="submit"
              disabled={busy || teamCode.length < 4 || !nickname.trim()}
              className="btn-gold flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-base font-bold"
            >
              {busy ? "Rejoining..." : "Rejoin & Unlock Room"}
              <ArrowRight className="h-5 w-5" />
            </button>
          </form>
        </div>
      )}
    </section>
  );
}

export default function EnterRoomPage({
  params,
}: {
  params: Promise<{ roomSlug: string }>;
}) {
  const { roomSlug } = use(params);

  return (
    <main className="safe-top safe-bottom mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-8">
      <Suspense
        fallback={
          <div className="rounded-[24px] border border-white/10 bg-[#141821] p-6 text-center text-sm text-[#98A2B3]">
            Loading doorway...
          </div>
        }
      >
        <EnterRoomHandler roomSlug={roomSlug} />
      </Suspense>
    </main>
  );
}
