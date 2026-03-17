import { NextResponse } from "next/server";
import { readFile, readdir, stat } from "node:fs/promises";
import { join, extname } from "node:path";
import { getSessionDir } from "@/lib/session";

const MIME_MAP: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ply": "application/octet-stream",
  ".json": "application/json",
  ".log": "text/plain",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; file: string[] }> }
) {
  const { id, file } = await params;

  // Prevent path traversal
  if (id.includes("..") || file.some((f) => f.includes(".."))) {
    return NextResponse.json({ error: "Invalid path" }, { status: 400 });
  }

  const sessionDir = getSessionDir(id);
  const filePath = join(sessionDir, ...file);

  // Ensure the resolved path is within the session directory
  if (!filePath.startsWith(sessionDir)) {
    return NextResponse.json({ error: "Invalid path" }, { status: 400 });
  }

  try {
    let resolvedPath = filePath;
    const fileStat = await stat(filePath);

    // sharp CLI writes output as a directory (e.g. scene.ply/) containing
    // the actual file. If the path is a directory, find the first matching
    // file inside it.
    if (fileStat.isDirectory()) {
      const entries = await readdir(filePath);
      const target = entries.find((e) => extname(e) === extname(filePath));
      if (!target) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
      resolvedPath = join(filePath, target);
      const innerStat = await stat(resolvedPath);
      if (!innerStat.isFile()) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
    } else if (!fileStat.isFile()) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const data = await readFile(resolvedPath);
    const ext = extname(resolvedPath);
    const contentType = MIME_MAP[ext] || "application/octet-stream";

    return new NextResponse(data, {
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(data.length),
      },
    });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
