import { NextResponse } from "next/server";
import { readFile, writeFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { getSessionDir, appendSessionLog, getNextSeqNum, fmtSeq } from "@/lib/session";
import { generateImage } from "@/lib/gemini";
import { getImageDimensions } from "@/lib/image-dimensions";

export async function POST(request: Request) {
  try {
    const { sessionId, prompt, wireframeDataUrl } = await request.json();
    if (!sessionId || !prompt || !wireframeDataUrl) {
      return NextResponse.json(
        { error: "Missing sessionId, prompt, or wireframeDataUrl" },
        { status: 400 }
      );
    }

    const sessionDir = getSessionDir(sessionId);

    // Find original image
    const files = await readdir(sessionDir);
    const originalFile = files.find((f) => f.startsWith("00-original."));
    if (!originalFile) {
      return NextResponse.json(
        { error: "Original image not found in session" },
        { status: 404 }
      );
    }

    const ext = originalFile.split(".").pop()!;
    const mimeMap: Record<string, string> = {
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      png: "image/png",
      webp: "image/webp",
    };
    const originalMime = mimeMap[ext] ?? "image/jpeg";
    const originalBuffer = await readFile(join(sessionDir, originalFile));
    const originalBase64 = originalBuffer.toString("base64");

    // Parse wireframe data URL
    const wireframeMatch = wireframeDataUrl.match(
      /^data:([^;]+);base64,(.+)$/
    );
    if (!wireframeMatch) {
      return NextResponse.json(
        { error: "Invalid wireframe data URL" },
        { status: 400 }
      );
    }
    const wireframeMime = wireframeMatch[1];
    const wireframeBase64 = wireframeMatch[2];

    // Call Gemini
    const dims = getImageDimensions(originalBuffer);
    const result = await generateImage(
      prompt,
      { data: originalBase64, mimeType: originalMime },
      { data: wireframeBase64, mimeType: wireframeMime },
      dims
    );

    // Save artifacts
    const seq = await getNextSeqNum(sessionId);
    const prefix = fmtSeq(seq);

    const generatedExt = result.mimeType === "image/png" ? "png" : "jpg";
    const generatedFilename = `${prefix}-generated.${generatedExt}`;

    await Promise.all([
      writeFile(join(sessionDir, generatedFilename), result.imageData),
      writeFile(join(sessionDir, `${prefix}-generate-prompt.txt`), prompt),
    ]);

    await appendSessionLog(
      sessionId,
      `${prefix} Generated image saved: ${generatedFilename}`
    );

    return NextResponse.json({
      ok: true,
      imageUrl: `/api/sessions/${sessionId}/${generatedFilename}`,
      filename: generatedFilename,
    });
  } catch (error) {
    console.error("Generate error:", error);
    const message =
      error instanceof Error ? error.message : "Generation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
