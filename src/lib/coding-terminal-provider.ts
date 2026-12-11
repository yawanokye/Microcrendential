import { FileType, Sandbox } from "e2b";
import { isWorkspaceFileName, WORKSPACE_MAX_FILES, WORKSPACE_MAX_FILE_BYTES, workspaceFiles, type WorkspaceFile } from "./coding-workspace-files";
import { terminalSessionMs } from "./coding-terminal-config";

const folder = "/home/user/ucc-workspace";
const opts = { user: "user", requestTimeoutMs: 8000 } as const;

export type TerminalBackend = {
  input(data: Uint8Array): Promise<void>;
  resize(cols: number, rows: number): Promise<void>;
  write(files: WorkspaceFile[]): Promise<void>;
  files(): Promise<WorkspaceFile[]>;
  close(): Promise<void>;
};

export async function createTerminalBackend(config: { apiKey: string; template: string }, id: string, files: WorkspaceFile[],
  output: (data: Uint8Array) => void, ended: () => void): Promise<TerminalBackend> {
  const sandbox = await Sandbox.create(config.template, {
    apiKey: config.apiKey,
    idempotencyKey: id,
    requestTimeoutMs: 20_000,
    timeoutMs: terminalSessionMs,
    allowInternetAccess: false,
    network: { allowPublicTraffic: false, exposeLocalhostPorts: false },
    metadata: { application: "ucc-growthplus-teaching-lab" },
  });
  const write = async (project: WorkspaceFile[]) => {
    await sandbox.files.write(workspaceFiles(project).map(file => ({ path: folder + "/" + file.name, data: file.text })), opts);
  };
  try {
    await sandbox.files.makeDir(folder, opts);
    await write(files);
    const shell = await sandbox.pty.create({ cols: 80, rows: 24, cwd: folder, user: "user", timeoutMs: terminalSessionMs, requestTimeoutMs: 10_000, onData: output });
    void shell.wait().then(ended, ended);
    return {
      input: async data => { await sandbox.pty.sendInput(shell.pid, data, { requestTimeoutMs: 5000 }); },
      resize: async (cols, rows) => { await sandbox.pty.resize(shell.pid, { cols, rows }, { requestTimeoutMs: 5000 }); },
      write,
      files: async () => {
        const entries = (await sandbox.files.list(folder, { ...opts, depth: 1 })).filter(file =>
          file.type === FileType.FILE && !file.symlinkTarget && isWorkspaceFileName(file.name));
        if (entries.length > WORKSPACE_MAX_FILES) throw new Error("Reduce the workspace to 12 supported files before saving.");
        const contents: WorkspaceFile[] = [];
        const signal = AbortSignal.timeout(12_000);
        for (const file of entries) {
          if (file.size > WORKSPACE_MAX_FILE_BYTES) throw new Error("Reduce each text file to 20 KB before capturing.");
          const stream = await sandbox.files.read(folder + "/" + file.name, { ...opts, format: "stream", signal });
          const reader = stream.getReader();
          const chunks: Uint8Array[] = [];
          let size = 0;
          try {
            for (;;) {
              const read = await reader.read();
              if (read.done) break;
              size += read.value.byteLength;
              if (size > WORKSPACE_MAX_FILE_BYTES) throw new Error("A workspace file exceeds 20 KB.");
              chunks.push(read.value);
            }
            contents.push({ name: file.name, text: new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)) });
          } finally { await reader.cancel().catch(() => undefined); reader.releaseLock(); }
        }
        return workspaceFiles(contents);
      },
      close: async () => { await sandbox.kill({ requestTimeoutMs: 8000 }); },
    };
  } catch (error) {
    await sandbox.kill({ requestTimeoutMs: 8000 }).catch(() => undefined);
    throw error;
  }
}
