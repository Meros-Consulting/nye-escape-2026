export const ROOM_PHOTOS_BUCKET = "room-photos";

export function extractRoomPhotoStoragePath(publicUrl: string): string | null {
  const marker = `/storage/v1/object/public/${ROOM_PHOTOS_BUCKET}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  const rawPath = publicUrl.slice(idx + marker.length);
  if (!rawPath) return null;
  try {
    return decodeURIComponent(rawPath);
  } catch {
    return rawPath;
  }
}
