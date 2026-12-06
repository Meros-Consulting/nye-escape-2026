import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { MemoryGameStore } from "./memory-store";
import { SupabaseGameStore } from "./supabase-store";
import type { GameStore } from "./types";

let singletonStore: GameStore | null = null;

export function getGameStore(): GameStore {
  if (singletonStore) return singletonStore;
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    singletonStore = new SupabaseGameStore(supabase);
  } else {
    singletonStore = new MemoryGameStore(true);
  }
  return singletonStore;
}

export type { GameStore } from "./types";
export { MemoryGameStore } from "./memory-store";
export { SupabaseGameStore } from "./supabase-store";
