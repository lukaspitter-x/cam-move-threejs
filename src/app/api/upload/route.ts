import { NextResponse } from "next/server";
import { writeFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { createSessionId, ensureSessionDir, appendSessionLog, initSeqNum } from "@/lib/session";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Invalid file type. Use JPG, PNG, or WebP." },
        { status: 400 }
      );
    }

    const sessionId = createSessionId();
    const sessionDir = await ensureSessionDir(sessionId);

    const ext = extname(file.name) || ".jpg";
    const originalFilename = `00-original${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(join(sessionDir, originalFilename), buffer);

    // Read image dimensions from form data (sent by client)
    const width = Number(formData.get("width")) || 0;
    const height = Number(formData.get("height")) || 0;

    // Persist dimensions so the generate route can read them
    await writeFile(
      join(sessionDir, "00-dimensions.json"),
      JSON.stringify({ width, height })
    );

    // Initialize sequence counter at 0 (upload is seq 00)
    await initSeqNum(sessionId, 0);

    const sizeMB = (file.size / (1024 * 1024)).toFixed(1);
    await appendSessionLog(
      sessionId,
      `00 Session created. Original: ${originalFilename} (${sizeMB}MB, ${width}x${height})`
    );

    return NextResponse.json({
      sessionId,
      dimensions: { width, height },
      filename: file.name,
    });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { error: "Upload failed" },
      { status: 500 }
    );
  }
}
