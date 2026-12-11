import { randomUUID } from "node:crypto";
import { terminalCapacity, terminalIdleMs, terminalSessionMs } from "./coding-terminal-config";
import type { TerminalBackend } from "./coding-terminal-provider";
import type { WorkspaceFile } from "./coding-workspace-files";

type Output = { index: number; data: Buffer };
type TerminalSession = {
  id: string; owner: string; binding: string; expiresAt: number; lastUse: number; backend?: TerminalBackend;
  output: Output[]; sequence: number; outputBytes: number; totalOutputBytes: number; ended: boolean; closed: boolean; inputBusy: boolean;
};
type Creator = (id: string, files: WorkspaceFile[], output: (bytes: Uint8Array) => void, ended: () => void) => Promise<TerminalBackend>;

export class TerminalError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

export class TerminalSessions {
  private readonly sessions = new Map<string, TerminalSession>();
  constructor(private readonly now = Date.now, private readonly capacity = terminalCapacity) {}
  private async close(session: TerminalSession) {
    if (session.closed) return;
    session.closed = true;
    try { await session.backend?.close(); } catch { /* Provider lifetime remains a hard safety bound. */ }
    finally { this.sessions.delete(session.id); }
  }
  async sweep() {
    const now = this.now();
    await Promise.all([...this.sessions.values()].filter(s => s.expiresAt <= now || s.backend && now - s.lastUse >= terminalIdleMs).map(s => this.close(s)));
  }
  async start(owner: string, binding: string, files: WorkspaceFile[], create: Creator) {
    await this.sweep();
    const existing = [...this.sessions.values()].find(s => s.owner === owner && !s.closed);
    if (existing?.binding === binding && existing.backend) return existing;
    if (existing) throw new TerminalError("Close your other terminal session before starting a new one.", 409);
    if (this.sessions.size >= this.capacity()) throw new TerminalError("All pilot terminal seats are in use. Try again shortly.", 429);
    const now = this.now();
    const session: TerminalSession = {
      id: randomUUID(), owner, binding, expiresAt: now + terminalSessionMs, lastUse: now,
      output: [], sequence: 0, outputBytes: 0, totalOutputBytes: 0, ended: false, closed: false, inputBusy: false,
    };
    this.sessions.set(session.id, session);
    const receive = (data: Uint8Array) => {
      if (session.closed) return;
      session.totalOutputBytes += data.byteLength;
      if (data.byteLength > 128 * 1024 || session.totalOutputBytes > 1024 * 1024) {
        session.ended = true; void this.close(session); return;
      }
      const record = { index: ++session.sequence, data: Buffer.from(data) };
      session.output.push(record); session.outputBytes += record.data.length;
      while (session.outputBytes > 64 * 1024 || session.output.length > 150) session.outputBytes -= session.output.shift()!.data.length;
    };
    try {
      session.backend = await create(session.id, files, receive, () => { session.ended = true; });
      if (session.closed) {
        await session.backend.close().catch(() => undefined);
        throw new TerminalError("The terminal output exceeded its limit. Start with a smaller run.", 429);
      }
      session.lastUse = this.now();
      return session;
    } catch (error) {
      await this.close(session);
      if (error instanceof TerminalError) throw error;
      throw new TerminalError("Could not start the isolated terminal. Try again or use the browser lab.", 503);
    }
  }
  async find(id: string, owner: string, binding: string) {
    const session = this.sessions.get(id);
    if (!session || session.owner !== owner || session.binding !== binding || session.closed || !session.backend) throw new TerminalError("This terminal session is no longer available.", 404);
    const now = this.now();
    if (session.expiresAt <= now || now - session.lastUse >= terminalIdleMs) {
      await this.close(session);
      throw new TerminalError("The terminal session expired. Saved project files are still available.", 410);
    }
    return { ...session, active: session, backend: session.backend };
  }
  async end(id: string, owner: string, binding: string) { await this.close((await this.find(id, owner, binding)).active); }
  read(session: TerminalSession, after: number) {
    return {
      sessionId: session.id, expiresAt: session.expiresAt, ended: session.ended,
      truncated: after < (session.output[0]?.index ?? session.sequence + 1) - 1,
      chunks: session.output.filter(item => item.index > after).map(item => ({ index: item.index, data: item.data.toString("base64") })),
    };
  }
}

const singleton = globalThis as typeof globalThis & { uccTerminalSessions?: TerminalSessions };
export const terminalSessions = singleton.uccTerminalSessions ??= new TerminalSessions();
let sweepStarted = false;
export function sweepTerminalsInBackground() {
  if (sweepStarted) return;
  sweepStarted = true;
  setInterval(() => void terminalSessions.sweep(), 30_000).unref();
}
