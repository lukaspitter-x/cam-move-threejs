import { NextResponse } from "next/server";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { getSessionDir, appendSessionLog, getNextSeqNum, fmtSeq } from "@/lib/session";

export async function POST(request: Request) {
  try {
    const { sessionId, camera, prompt, payload, wireframeDataUrl } = await request.json();
    if (!sessionId) {
      return NextResponse.json({ error: "Missing sessionId" }, { status: 400 });
    }

    const sessionDir = getSessionDir(sessionId);
    const seq = await getNextSeqNum(sessionId);
    const prefix = fmtSeq(seq);

    const writes: Promise<void>[] = [];

    if (camera) {
      writes.push(
        writeFile(join(sessionDir, `${prefix}-camera.json`), JSON.stringify(camera, null, 2))
      );
    }
    if (prompt) {
      writes.push(
        writeFile(join(sessionDir, `${prefix}-prompt.txt`), prompt)
      );
    }
    if (payload) {
      writes.push(
        writeFile(join(sessionDir, `${prefix}-payload.json`), JSON.stringify(payload, null, 2))
      );
    }
    if (wireframeDataUrl && typeof wireframeDataUrl === "string") {
      const base64 = wireframeDataUrl.replace(/^data:image\/\w+;base64,/, "");
      writes.push(
        writeFile(join(sessionDir, `${prefix}-wireframe.png`), Buffer.from(base64, "base64"))
      );
    }

    await Promise.all(writes);

    await appendSessionLog(
      sessionId,
      `${prefix} Export artifacts saved: ${[
        camera && `${prefix}-camera.json`,
        prompt && `${prefix}-prompt.txt`,
        payload && `${prefix}-payload.json`,
        wireframeDataUrl && `${prefix}-wireframe.png`,
      ].filter(Boolean).join(", ")}`
    );

    return NextResponse.json({ ok: true, seq });
  } catch (error) {
    console.error("Export error:", error);
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }
}
