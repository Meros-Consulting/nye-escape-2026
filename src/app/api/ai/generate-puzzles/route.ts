import { NextResponse } from "next/server";
import { z } from "zod";
import { isAdminRequestAuthenticated } from "@/lib/admin-auth";
import { generateRoomPuzzlesFromPhotos, getGeminiModel } from "@/lib/gemini";

const RequestSchema = z.object({
  roomName: z.string().min(1),
  roomSubtitle: z.string().nullable().optional(),
  hostNotes: z.string().max(600).optional(),
  images: z
    .array(
      z.object({
        mimeType: z.string().regex(/^image\/(jpeg|png|webp)$/),
        base64Data: z.string().min(50),
      }),
    )
    .min(1)
    .max(6),
});

export async function POST(request: Request) {
  const authed = await isAdminRequestAuthenticated();
  if (!authed) {
    return NextResponse.json({ error: "Admin session required" }, { status: 401 });
  }

  let parsedBody: z.infer<typeof RequestSchema>;
  try {
    const json = await request.json();
    parsedBody = RequestSchema.parse(json);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Please attach 1–6 JPEG/PNG/WebP photos.",
      },
      { status: 400 },
    );
  }

  try {
    const puzzles = await generateRoomPuzzlesFromPhotos(parsedBody);
    return NextResponse.json({
      model: getGeminiModel(),
      puzzles,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to generate puzzles from photos.",
      },
      { status: 500 },
    );
  }
}
