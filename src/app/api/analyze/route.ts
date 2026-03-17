import { NextResponse } from "next/server";
import { readFile, writeFile, readdir } from "node:fs/promises";
import { join, extname } from "node:path";
import { getSessionDir, appendSessionLog, getNextSeqNum, fmtSeq } from "@/lib/session";
import { analyzeScene } from "@/lib/gemini";

const MIME_MAP: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

export async function POST(request: Request) {
  try {
    const { sessionId } = await request.json();
    if (!sessionId) {
      return NextResponse.json({ error: "Missing sessionId" }, { status: 400 });
    }

    const sessionDir = getSessionDir(sessionId);

    // Find original image (now with 00- prefix)
    const files = await readdir(sessionDir);
    const imageFile = files.find((f) => f.startsWith("00-original"));
    if (!imageFile) {
      return NextResponse.json({ error: "No image found" }, { status: 404 });
    }

    const imagePath = join(sessionDir, imageFile);
    const imageBuffer = await readFile(imagePath);
    const ext = extname(imageFile);
    const mimeType = MIME_MAP[ext] || "image/jpeg";

    // Read dimensions for logging
    let dimStr = "";
    try {
      const dimJson = await readFile(join(sessionDir, "00-dimensions.json"), "utf-8");
      const dim = JSON.parse(dimJson);
      dimStr = `${dim.width}x${dim.height}`;
    } catch { /* ignore */ }

    const seq = await getNextSeqNum(sessionId);
    const prefix = fmtSeq(seq);

    await appendSessionLog(sessionId, `${prefix} Gemini analysis started (image: ${imageFile}${dimStr ? `, ${dimStr}` : ""})`);

    const startTime = Date.now();
    const { scene, rawResponse, prompt } = await analyzeScene(imageBuffer, mimeType, sessionId);
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

    // Save all artifacts with numbered prefixes
    await writeFile(join(sessionDir, `${prefix}-gemini-prompt.txt`), prompt);
    await writeFile(join(sessionDir, `${prefix}-gemini-response.json`), rawResponse);
    await writeFile(join(sessionDir, `${prefix}-scene.json`), JSON.stringify(scene, null, 2));

    await appendSessionLog(sessionId, `${prefix} Gemini response received (${elapsed}s) → ${prefix}-gemini-response.json`);
    await appendSessionLog(
      sessionId,
      `${prefix} Scene validated: ${scene.objects.length} objects, roomType=${scene.roomType} → ${prefix}-scene.json`
    );

    return NextResponse.json(scene);
  } catch (error) {
    console.error("Analyze error:", error);
    const message = error instanceof Error ? error.message : "Analysis failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
