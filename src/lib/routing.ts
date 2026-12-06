export interface RoomOccupancySnapshot {
  slug: string;
  sortOrder: number;
  activeTeamCount: number;
}

/**
 * Picks a team's starting room by rotating deterministically through all rooms
 * in creation order. With 3 teams and 4 rooms, Team 1 -> Kitchen, Team 2 -> Plug,
 * Team 3 -> Green Room, leaving Great Hall open so no team ever waits.
 */
export function pickStartingRoom(
  rooms: readonly { slug: string; sortOrder: number }[],
  existingTeamCount: number,
): string {
  if (rooms.length === 0) {
    throw new Error("At least one room is required");
  }
  const ordered = [...rooms].sort((a, b) => a.sortOrder - b.sortOrder);
  return ordered[existingTeamCount % ordered.length].slug;
}

/**
 * Picks the next room dynamically: the least-occupied unvisited room.
 * Ties break by the team's circular rotation order starting after their rotationIndex.
 * Returns null if all rooms have been visited.
 */
export function pickNextRoom(
  rooms: readonly RoomOccupancySnapshot[],
  visitedRooms: readonly string[],
  rotationIndex: number,
): string | null {
  const visited = new Set(visitedRooms);
  const ordered = [...rooms].sort((a, b) => a.sortOrder - b.sortOrder);
  const unvisited = ordered.filter((r) => !visited.has(r.slug));
  if (unvisited.length === 0) return null;

  const total = ordered.length;
  const orderIndex = new Map(ordered.map((r, idx) => [r.slug, idx]));

  const rotatedDistance = (slug: string): number => {
    const idx = orderIndex.get(slug) ?? 0;
    return (idx - (rotationIndex % total) + total) % total;
  };

  unvisited.sort((a, b) => {
    if (a.activeTeamCount !== b.activeTeamCount) {
      return a.activeTeamCount - b.activeTeamCount;
    }
    return rotatedDistance(a.slug) - rotatedDistance(b.slug);
  });

  return unvisited[0].slug;
}
