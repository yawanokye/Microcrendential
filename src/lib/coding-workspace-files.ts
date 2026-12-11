export type WorkspaceFile = { name: string; text: string };

export const WORKSPACE_MAX_FILES = 12;
export const WORKSPACE_MAX_FILE_BYTES = 20_000;
export const WORKSPACE_MAX_BYTES = 90_000;

export function isWorkspaceFileName(name: string) {
  return /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,48}\.(?:py|js|mjs|cjs|json|csv|txt|md|sql)$/.test(name);
}

/** Protected text project snapshots. The pilot workspace does not accept executables or hidden files. */
export function workspaceFiles(value: unknown): WorkspaceFile[] {
  if (!Array.isArray(value) || !value.length || value.length > WORKSPACE_MAX_FILES) throw new Error("Save 1 to 12 project files.");
  const names = new Set<string>();
  let total = 0;
  return value.map(file => {
    if (!file || typeof file.name !== "string" || !isWorkspaceFileName(file.name) || typeof file.text !== "string" || file.text.includes("\0")) {
      throw new Error("Use simple names and supported text files, such as main.py or notes.md.");
    }
    if (names.has(file.name.toLowerCase())) throw new Error("Each project file must have a unique name.");
    names.add(file.name.toLowerCase());
    const bytes = new TextEncoder().encode(file.text).length;
    total += bytes;
    if (bytes > WORKSPACE_MAX_FILE_BYTES || total > WORKSPACE_MAX_BYTES) throw new Error("Keep each project file under 20 KB and the project under 90 KB.");
    return { name: file.name, text: file.text };
  });
}
