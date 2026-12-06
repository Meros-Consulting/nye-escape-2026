export interface ResizedPhoto {
  name: string;
  mimeType: "image/jpeg";
  base64Data: string;
  previewUrl: string;
}

/**
 * Resizes an uploaded room photo client-side to <= 1024px on its longest edge
 * as JPEG (quality 0.72) so 5-6 photos upload quickly and stay well within
 * Netlify's function payload and timeout limits.
 */
export async function resizeRoomPhoto(
  file: File,
  maxDimension = 1024,
): Promise<ResizedPhoto> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Could not initialize image canvas");
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
  const base64Data = dataUrl.split(",")[1] || "";

  return {
    name: file.name,
    mimeType: "image/jpeg",
    base64Data,
    previewUrl: dataUrl,
  };
}
