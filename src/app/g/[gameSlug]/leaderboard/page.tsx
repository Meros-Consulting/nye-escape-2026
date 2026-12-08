"use client";

import { use } from "react";
import { TvLeaderboardClient } from "@/components/leaderboard/TvLeaderboardClient";

export default function ScopedTvLeaderboardPage({
  params,
}: {
  params: Promise<{ gameSlug: string }>;
}) {
  const { gameSlug } = use(params);
  return <TvLeaderboardClient gameSlug={gameSlug} />;
}
