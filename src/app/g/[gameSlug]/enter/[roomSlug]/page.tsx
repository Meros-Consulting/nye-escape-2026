"use client";

import { use } from "react";
import EnterRoomPage from "@/app/enter/[roomSlug]/page";

export default function ScopedEnterRoomPage({
  params,
}: {
  params: Promise<{ gameSlug: string; roomSlug: string }>;
}) {
  const { roomSlug } = use(params);
  return <EnterRoomPage params={Promise.resolve({ roomSlug })} />;
}
