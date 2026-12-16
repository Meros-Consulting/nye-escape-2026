import { beforeEach, describe, expect, it, vi } from "vitest";
import { extractRoomPhotoStoragePath } from "@/lib/storage-paths";

const mockGetAuthenticatedHost = vi.fn();
const mockGetSupabaseAuthServerClient = vi.fn();
const mockGetSupabaseServiceClient = vi.fn();

vi.mock("@/lib/host-auth", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/host-auth")>("@/lib/host-auth");
  return {
    ...actual,
    getAuthenticatedHost: () => mockGetAuthenticatedHost(),
    getSupabaseAuthServerClient: () => mockGetSupabaseAuthServerClient(),
  };
});

vi.mock("@/lib/supabase/server", () => ({
  getSupabaseServiceClient: () => mockGetSupabaseServiceClient(),
}));

import { DELETE } from "@/app/api/admin/account/route";

function makeRequest(body: unknown) {
  return new Request("http://localhost:3000/api/admin/account", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("extractRoomPhotoStoragePath", () => {
  it("extracts relative storage path from a Supabase public URL", () => {
    const url =
      "https://abc.supabase.co/storage/v1/object/public/room-photos/game-1/kitchen/photo%201.jpg";
    expect(extractRoomPhotoStoragePath(url)).toBe("game-1/kitchen/photo 1.jpg");
  });

  it("returns null for unrelated URLs or empty paths", () => {
    expect(
      extractRoomPhotoStoragePath("https://example.com/images/kitchen.jpg"),
    ).toBeNull();
    expect(
      extractRoomPhotoStoragePath(
        "https://abc.supabase.co/storage/v1/object/public/room-photos/",
      ),
    ).toBeNull();
  });
});

describe("DELETE /api/admin/account", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    mockGetAuthenticatedHost.mockResolvedValue({ status: "unauthenticated" });
    const res = await DELETE(makeRequest({ confirmEmail: "host@example.com" }));
    expect(res.status).toBe(401);
  });

  it("returns 400 in Solo/Demo mode", async () => {
    mockGetAuthenticatedHost.mockResolvedValue({
      status: "ok",
      host: {
        mode: "solo-demo",
        userId: null,
        email: "demo@local",
        role: "super_admin",
      },
    });
    const res = await DELETE(makeRequest({ confirmEmail: "demo@local" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when confirmation email does not match", async () => {
    mockGetAuthenticatedHost.mockResolvedValue({
      status: "ok",
      host: {
        mode: "supabase",
        userId: "user-123",
        email: "host@example.com",
        role: "host",
      },
    });
    const res = await DELETE(
      makeRequest({ confirmEmail: "wrong@example.com" }),
    );
    expect(res.status).toBe(400);
  });

  it("deletes storage photos, owned games, host invite, and auth user in order", async () => {
    const steps: string[] = [];

    mockGetAuthenticatedHost.mockResolvedValue({
      status: "ok",
      host: {
        mode: "supabase",
        userId: "user-123",
        email: "host@example.com",
        role: "host",
      },
    });

    const signOut = vi.fn(async () => {
      steps.push("signOut");
      return { error: null };
    });
    mockGetSupabaseAuthServerClient.mockResolvedValue({
      auth: { signOut },
    });

    const storageRemove = vi.fn(async (paths: string[]) => {
      steps.push(`storage.remove:${paths.join(",")}`);
      return { error: null };
    });

    const deleteUser = vi.fn(async (id: string) => {
      steps.push(`auth.deleteUser:${id}`);
      return { error: null };
    });

    mockGetSupabaseServiceClient.mockReturnValue({
      storage: {
        from: vi.fn(() => ({ remove: storageRemove })),
      },
      auth: {
        admin: { deleteUser },
      },
      from: vi.fn((table: string) => {
        if (table === "games") {
          return {
            select: () => ({
              eq: async () => ({
                data: [{ id: "game-1" }, { id: "game-2" }],
                error: null,
              }),
            }),
            delete: () => ({
              in: async (_col: string, ids: string[]) => {
                steps.push(`games.delete:${ids.join(",")}`);
                return { error: null };
              },
            }),
          };
        }
        if (table === "rooms") {
          return {
            select: () => ({
              in: async () => ({
                data: [
                  {
                    photo_urls: [
                      "https://abc.supabase.co/storage/v1/object/public/room-photos/game-1/k.jpg",
                      "https://ignored.example.com/other.jpg",
                    ],
                  },
                ],
                error: null,
              }),
            }),
          };
        }
        if (table === "host_invites") {
          return {
            delete: () => ({
              eq: async (_col: string, email: string) => {
                steps.push(`host_invites.delete:${email}`);
                return { error: null };
              },
            }),
          };
        }
        throw new Error(`Unexpected table: ${table}`);
      }),
    });

    const res = await DELETE(
      makeRequest({ confirmEmail: "  HOST@EXAMPLE.COM  " }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      deletedGamesCount: number;
      deletedPhotosCount: number;
    };
    expect(body).toEqual({
      ok: true,
      deletedGamesCount: 2,
      deletedPhotosCount: 1,
    });
    expect(steps).toEqual([
      "storage.remove:game-1/k.jpg",
      "games.delete:game-1,game-2",
      "host_invites.delete:host@example.com",
      "auth.deleteUser:user-123",
      "signOut",
    ]);
  });
});
