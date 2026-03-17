import { existsSync } from "node:fs";
import { mkdir, appendFile, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const SESSIONS_ROOT = join(process.cwd(), "sessions");

export function createSessionId(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0");
  const mi = String(now.getMinutes()).padStart(2, "0");

  let id = `${yy}${mm}${dd}-${hh}${mi}`;
  let counter = 1;

  while (existsSync(join(SESSIONS_ROOT, id))) {
    id = `${yy}${mm}${dd}-${hh}${mi}-${counter}`;
    counter++;
  }

  return id;
}

export function getSessionDir(id: string): string {
  return join(SESSIONS_ROOT, id);
}

export async function ensureSessionDir(id: string): Promise<string> {
  const dir = getSessionDir(id);
  await mkdir(dir, { recursive: true });
  return dir;
}

export async function appendSessionLog(
  id: string,
  message: string
): Promise<void> {
  const logPath = join(getSessionDir(id), "session.log");
  const timestamp = new Date().toISOString();
  await appendFile(logPath, `[${timestamp}] ${message}\n`);
}

// --- Sequential file numbering ---

const seqCounters = new Map<string, number>();

export async function getNextSeqNum(sessionId: string): Promise<number> {
  if (!seqCounters.has(sessionId)) {
    const seqPath = join(getSessionDir(sessionId), ".seq");
    try {
      const val = await readFile(seqPath, "utf-8");
      seqCounters.set(sessionId, parseInt(val, 10) || 0);
    } catch {
      seqCounters.set(sessionId, 0);
    }
  }
  const next = (seqCounters.get(sessionId) ?? 0) + 1;
  seqCounters.set(sessionId, next);
  const seqPath = join(getSessionDir(sessionId), ".seq");
  await writeFile(seqPath, String(next));
  return next;
}

export async function initSeqNum(sessionId: string, value: number): Promise<void> {
  seqCounters.set(sessionId, value);
  const seqPath = join(getSessionDir(sessionId), ".seq");
  await writeFile(seqPath, String(value));
}

export function fmtSeq(n: number): string {
  return String(n).padStart(2, "0");
}

export async function listSessions(): Promise<string[]> {
  if (!existsSync(SESSIONS_ROOT)) return [];
  const entries = await readdir(SESSIONS_ROOT, { withFileTypes: true });
  return entries
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort()
    .reverse();
}
