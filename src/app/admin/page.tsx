"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Archive,
  Check,
  Copy,
  ExternalLink,
  LogOut,
  Plus,
  Printer,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { buildGameLobbyUrl } from "@/lib/qr";
import { shareInvite } from "@/lib/native-bridge";
import { LegalFooterLinks } from "@/components/legal/LegalPageLayout";
import { getStoryArc } from "@/lib/story-engine";
import type { GameStatus, StoryArcId } from "@/types/game";

interface EscapeSummary {
  id: string;
  slug: string;
  joinCode: string;
  title: string;
  status: GameStatus;
  defaultStoryId: StoryArcId;
  roomCount: number;
  publishedTaskCount: number;
  teamCount: number;
  createdAt: string;
  archivedAt: string | null;
  buildStep?: number;
  approvedAt?: string | null;
  unlockedAt?: string | null;
}

interface HostInfo {
  mode: "supabase" | "solo-demo";
  email: string | null;
  role: "host" | "super_admin";
}

interface HostInviteRow {
  email: string;
  role: "host" | "super_admin";
  note: string | null;
  created_at: string;
}

export default function MyEscapesDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [host, setHost] = useState<HostInfo | null>(null);
  const [games, setGames] = useState<EscapeSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  // Super-admin invite panel
  const [invites, setInvites] = useState<HostInviteRow[]>([]);
  const [envEmails, setEnvEmails] = useState<string[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteNote, setInviteNote] = useState("");
  const [inviteBusy, setInviteBusy] = useState(false);

  // Account deletion modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [confirmDeleteEmail, setConfirmDeleteEmail] = useState("");
  const [deleteAccountBusy, setDeleteAccountBusy] = useState(false);
  const [deleteAccountError, setDeleteAccountError] = useState<string | null>(
    null,
  );

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!host?.email || deleteAccountBusy) return;
    setDeleteAccountBusy(true);
    setDeleteAccountError(null);
    try {
      const res = await fetch("/api/admin/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmEmail: confirmDeleteEmail.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setDeleteAccountError(data.error || "Could not delete account.");
        setDeleteAccountBusy(false);
        return;
      }
      router.replace("/admin/login?deleted=1");
    } catch {
      setDeleteAccountError("Network error while deleting account.");
      setDeleteAccountBusy(false);
    }
  };

  const loadGames = useCallback(async () => {
    const res = await fetch("/api/admin/games");
    if (res.status === 401 || res.status === 403) {
      router.replace("/admin/login");
      return;
    }
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error || "Could not load your escapes.");
      setLoading(false);
      return;
    }
    const data = (await res.json()) as {
      host: HostInfo;
      games: EscapeSummary[];
    };
    setHost(data.host);
    setGames(data.games);
    setLoading(false);

    if (data.host.role === "super_admin" && data.host.mode === "supabase") {
      const invRes = await fetch("/api/admin/invites");
      if (invRes.ok) {
        const invData = (await invRes.json()) as {
          envEmails: string[];
          invites: HostInviteRow[];
        };
        setEnvEmails(invData.envEmails);
        setInvites(invData.invites);
      }
    }
  }, [router]);

  useEffect(() => {
    void loadGames();
  }, [loadGames]);

  const handleSignOut = async () => {
    await fetch("/api/admin/auth/signout", { method: "POST" });
    router.replace("/admin/login");
  };

  const handleCopyLink = async (game: EscapeSummary) => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const url = buildGameLobbyUrl(origin, game.slug);
    const result = await shareInvite({
      title: `Join ${game.title}`,
      text: `Join our escape room! Escape code: ${game.joinCode}`,
      url,
    });
    if (result === "clipboard") {
      setCopiedId(game.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } else if (result === "unsupported") {
      setNotice(`Guest link: ${url}`);
    }
  };

  const handleClone = async (game: EscapeSummary) => {
    setNotice(null);
    const res = await fetch("/api/admin/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "clone_game",
        gameId: game.id,
        title: `${game.title} (Copy)`,
      }),
    });
    if (res.ok) {
      setNotice(`Cloned "${game.title}" into a new escape.`);
      await loadGames();
    }
  };

  const handleToggleArchive = async (game: EscapeSummary) => {
    const res = await fetch("/api/admin/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "archive_game",
        gameId: game.id,
        archived: !game.archivedAt,
      }),
    });
    if (res.ok) {
      setNotice(
        game.archivedAt
          ? `Restored "${game.title}".`
          : `Archived "${game.title}".`,
      );
      await loadGames();
    }
  };

  const handleAddInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || inviteBusy) return;
    setInviteBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: inviteEmail.trim(),
          note: inviteNote.trim() || undefined,
        }),
      });
      if (res.ok) {
        setNotice(`Invited ${inviteEmail.trim()} as a host.`);
        setInviteEmail("");
        setInviteNote("");
        await loadGames();
      }
    } finally {
      setInviteBusy(false);
    }
  };

  const handleRemoveInvite = async (email: string) => {
    const res = await fetch("/api/admin/invites", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    if (res.ok) {
      setNotice(`Removed ${email} from host invites.`);
      await loadGames();
    }
  };

  const visibleGames = games.filter((g) =>
    showArchived ? Boolean(g.archivedAt) : !g.archivedAt,
  );
  const archivedCount = games.filter((g) => Boolean(g.archivedAt)).length;

  if (loading) {
    return (
      <main className="flex min-h-dvh items-center justify-center text-sm text-[#98A2B3]">
        Loading your escapes...
      </main>
    );
  }

  return (
    <div className="min-h-dvh bg-[#0C0E13] text-[#F5F7FA]">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#141821]/95 px-6 py-4 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#E5B85B]/40 bg-[#E5B85B]/15 text-[#E5B85B]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight">
                Host Console · My Escapes
              </h1>
              <p className="text-xs text-[#98A2B3]">
                {host?.email || "Solo Demo Mode"}
                {host?.role === "super_admin" ? " · Super Admin" : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/admin/new"
              className="btn-gold inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold"
            >
              <Plus className="h-4 w-4" />
              New Escape
            </Link>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/10 bg-[#1B202C] px-3 text-xs font-semibold text-[#98A2B3] hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-8">
        {notice && (
          <div className="rounded-2xl border border-[#34D399]/30 bg-[#34D399]/10 px-4 py-3 text-xs font-medium text-[#A7F3D0]">
            {notice}
          </div>
        )}
        {error && (
          <div className="rounded-2xl border border-[#F87171]/30 bg-[#F87171]/10 px-4 py-3 text-xs text-[#FCA5A5]">
            {error}
          </div>
        )}

        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#98A2B3]">
              {showArchived ? `Archived Escapes (${archivedCount})` : `Active Escapes (${visibleGames.length})`}
            </h2>
            {archivedCount > 0 && (
              <button
                type="button"
                onClick={() => setShowArchived((v) => !v)}
                className="text-xs font-semibold text-[#E5B85B] hover:underline"
              >
                {showArchived ? "Show Active" : `Show Archived (${archivedCount})`}
              </button>
            )}
          </div>

          {visibleGames.length === 0 ? (
            <div className="rounded-[24px] border border-dashed border-white/15 bg-[#141821]/60 p-10 text-center">
              <Sparkles className="mx-auto mb-3 h-8 w-8 text-[#E5B85B]" />
              <h3 className="mb-1 text-lg font-bold">
                {showArchived ? "No archived escapes" : "Create your first escape"}
              </h3>
              <p className="mx-auto mb-6 max-w-md text-sm text-[#98A2B3]">
                Pick a room layout, upload room photos for AI puzzle drafts, and
                print doorway QR posters. Guests join with zero login.
              </p>
              {!showArchived && (
                <Link
                  href="/admin/new"
                  className="btn-gold inline-flex h-12 items-center gap-2 rounded-2xl px-6 text-sm font-bold"
                >
                  <Plus className="h-4 w-4" />
                  Set Up a New Escape
                </Link>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {visibleGames.map((game) => {
                const story = getStoryArc(game.defaultStoryId);
                return (
                  <article
                    key={game.id}
                    className="flex flex-col justify-between gap-4 rounded-[24px] border border-white/10 bg-[#141821] p-5 shadow-xl"
                  >
                    <div>
                      <div className="mb-2 flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-lg font-bold tracking-tight text-[#F5F7FA]">
                            {game.title}
                          </h3>
                          <p className="text-xs text-[#98A2B3]">
                            /g/{game.slug} · Story: {story.shortTitle}
                          </p>
                        </div>
                        <span className="rounded-full border border-[#E5B85B]/30 bg-[#E5B85B]/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#E5B85B]">
                          {game.status === "setup"
                            ? `Setup · Step ${Math.min(5, Math.max(3, game.buildStep || 3))}/5`
                            : game.status}
                        </span>
                      </div>

                      <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-white/8 bg-[#0C0E13] p-3 text-center">
                        <div>
                          <div className="font-mono-tabular text-base font-bold text-[#F5F7FA]">
                            {game.joinCode || "—"}
                          </div>
                          <div className="text-[10px] uppercase tracking-wider text-[#667085]">
                            Game Code
                          </div>
                        </div>
                        <div>
                          <div className="font-mono-tabular text-base font-bold text-[#F5F7FA]">
                            {game.roomCount}
                          </div>
                          <div className="text-[10px] uppercase tracking-wider text-[#667085]">
                            Rooms ({game.publishedTaskCount} live)
                          </div>
                        </div>
                        <div>
                          <div className="font-mono-tabular text-base font-bold text-[#F5F7FA]">
                            {game.teamCount}
                          </div>
                          <div className="text-[10px] uppercase tracking-wider text-[#667085]">
                            Teams
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {game.status === "setup" ? (
                        <Link
                          href={`/admin/${game.id}/build?step=${Math.min(5, Math.max(3, game.buildStep || 3))}`}
                          className="btn-gold inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-xs font-bold"
                        >
                          Continue Setup (Step {Math.min(5, Math.max(3, game.buildStep || 3))}/5)
                        </Link>
                      ) : (
                        <Link
                          href={`/admin/${game.id}`}
                          className="btn-gold inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-xs font-bold"
                        >
                          Open Console
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleCopyLink(game)}
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/10 bg-[#1B202C] px-3 text-xs font-semibold text-[#F5F7FA] hover:border-white/25"
                      >
                        {copiedId === game.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#34D399]" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Guest Link
                          </>
                        )}
                      </button>
                      <Link
                        href={`/admin/${game.id}/posters`}
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/10 bg-[#1B202C] px-3 text-xs font-semibold text-[#98A2B3] hover:text-white"
                        title="Print Pack"
                      >
                        <Printer className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        href={`/g/${game.slug}/leaderboard`}
                        target="_blank"
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/10 bg-[#1B202C] px-3 text-xs font-semibold text-[#98A2B3] hover:text-white"
                        title="TV Leaderboard"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => void handleClone(game)}
                        className="inline-flex h-10 items-center gap-1 rounded-xl border border-white/10 bg-[#1B202C] px-3 text-xs font-semibold text-[#98A2B3] hover:text-white"
                        title="Clone Escape"
                      >
                        Clone
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleArchive(game)}
                        className="inline-flex h-10 items-center justify-center rounded-xl border border-white/10 bg-[#1B202C] px-3 text-xs text-[#98A2B3] hover:text-[#FCA5A5]"
                        title={game.archivedAt ? "Restore" : "Archive"}
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Super-Admin Invite Manager */}
        {host?.role === "super_admin" && host.mode === "supabase" && (
          <section className="rounded-[24px] border border-white/10 bg-[#141821] p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#E5B85B]" />
                <div>
                  <h2 className="text-base font-bold">Invited Hosts</h2>
                  <p className="text-xs text-[#98A2B3]">
                    Only invited emails can sign in with Magic Link or Google to
                    create and run escapes.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#0C0E13] px-3 py-1 text-xs text-[#98A2B3]">
                <Users className="h-3.5 w-3.5" />
                {envEmails.length + invites.length} allowed
              </span>
            </div>

            <form
              onSubmit={handleAddInvite}
              className="mb-5 flex flex-wrap gap-2"
            >
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="friend@example.com"
                className="h-11 min-w-[220px] flex-1 rounded-xl border border-white/12 bg-[#1B202C] px-3.5 text-sm text-[#F5F7FA] placeholder:text-[#667085] focus:border-[#E5B85B] focus:outline-none"
              />
              <input
                type="text"
                value={inviteNote}
                onChange={(e) => setInviteNote(e.target.value)}
                placeholder="Note (e.g. Sarah's 30th)"
                className="h-11 min-w-[180px] flex-1 rounded-xl border border-white/12 bg-[#1B202C] px-3.5 text-sm text-[#F5F7FA] placeholder:text-[#667085] focus:border-[#E5B85B] focus:outline-none"
              />
              <button
                type="submit"
                disabled={inviteBusy || !inviteEmail.trim()}
                className="btn-gold inline-flex h-11 items-center gap-1.5 rounded-xl px-4 text-xs font-bold"
              >
                <UserPlus className="h-4 w-4" />
                {inviteBusy ? "Inviting..." : "Invite Host"}
              </button>
            </form>

            <div className="flex flex-col gap-2">
              {envEmails.map((em) => (
                <div
                  key={em}
                  className="flex items-center justify-between rounded-xl border border-white/8 bg-[#0C0E13] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-semibold text-[#F5F7FA]">{em}</span>
                    <span className="ml-2 rounded-full bg-[#E5B85B]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#E5B85B]">
                      Env Super Admin
                    </span>
                  </div>
                </div>
              ))}
              {invites.map((inv) => (
                <div
                  key={inv.email}
                  className="flex items-center justify-between rounded-xl border border-white/8 bg-[#0C0E13] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-semibold text-[#F5F7FA]">
                      {inv.email}
                    </span>
                    <span className="ml-2 rounded-full bg-white/8 px-2 py-0.5 text-[10px] uppercase text-[#98A2B3]">
                      {inv.role}
                    </span>
                    {inv.note && (
                      <span className="ml-2 text-[#667085]">· {inv.note}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRemoveInvite(inv.email)}
                    className="rounded-lg p-1.5 text-[#98A2B3] hover:bg-white/5 hover:text-[#FCA5A5]"
                    aria-label={`Remove ${inv.email}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {host?.mode === "supabase" && host.email && (
          <section className="mt-8 rounded-[24px] border border-[#F87171]/25 bg-[#141821] p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FCA5A5]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Account Settings
                </div>
                <p className="mt-1 text-xs text-[#98A2B3]">
                  Signed in as{" "}
                  <span className="font-semibold text-[#F5F7FA]">
                    {host.email}
                  </span>
                  . Permanently delete your Host account, hosted escapes, and
                  uploaded room photos.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href="/account-deletion"
                  className="rounded-xl border border-white/10 bg-[#0C0E13] px-3 py-2 text-xs font-semibold text-[#98A2B3] transition hover:text-[#F5F7FA]"
                >
                  Data Policy
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteEmail("");
                    setDeleteAccountError(null);
                    setDeleteModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#F87171]/40 bg-[#F87171]/10 px-3.5 py-2 text-xs font-bold text-[#FCA5A5] transition hover:bg-[#F87171]/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Account
                </button>
              </div>
            </div>
          </section>
        )}

        {deleteModalOpen && host?.email && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <div className="w-full max-w-md rounded-[24px] border border-[#F87171]/35 bg-[#141821] p-6 shadow-2xl">
              <div className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FCA5A5]">
                <AlertTriangle className="h-4 w-4" />
                Permanent Action
              </div>
              <h2
                id="delete-account-title"
                className="text-lg font-bold text-[#F5F7FA]"
              >
                Delete your Host account?
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#98A2B3]">
                This permanently removes your Host login, all escapes you own,
                their leaderboards, and all uploaded room photos. This cannot be
                undone.
              </p>

              <form
                onSubmit={handleDeleteAccount}
                className="mt-4 flex flex-col gap-3"
              >
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="confirm-delete-email"
                    className="text-xs font-semibold text-[#D0D5DD]"
                  >
                    Type{" "}
                    <span className="font-mono text-[#F5F7FA]">
                      {host.email}
                    </span>{" "}
                    to confirm
                  </label>
                  <input
                    id="confirm-delete-email"
                    type="email"
                    required
                    autoComplete="off"
                    value={confirmDeleteEmail}
                    onChange={(e) => setConfirmDeleteEmail(e.target.value)}
                    placeholder={host.email}
                    className="h-11 w-full rounded-xl border border-white/15 bg-[#0C0E13] px-3.5 text-sm text-[#F5F7FA] placeholder:text-[#667085] focus:border-[#F87171] focus:outline-none"
                  />
                </div>

                {deleteAccountError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-3 py-2 text-xs text-[#FCA5A5]"
                  >
                    {deleteAccountError}
                  </div>
                )}

                <div className="mt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={deleteAccountBusy}
                    onClick={() => setDeleteModalOpen(false)}
                    className="h-10 rounded-xl border border-white/10 bg-[#1B202C] px-4 text-xs font-semibold text-[#D0D5DD] hover:bg-[#232938]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={
                      deleteAccountBusy ||
                      confirmDeleteEmail.trim().toLowerCase() !==
                        host.email.toLowerCase()
                    }
                    className="h-10 rounded-xl bg-[#EF4444] px-4 text-xs font-bold text-white transition hover:bg-[#DC2626] disabled:opacity-50"
                  >
                    {deleteAccountBusy
                      ? "Deleting..."
                      : "Permanently Delete Account"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <footer className="mt-10 border-t border-white/8 pt-6">
          <LegalFooterLinks />
        </footer>
      </main>
    </div>
  );
}
