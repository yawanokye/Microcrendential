export type TerminalProfile = "coding" | "defensive";
export const terminalSessionMs = 20 * 60_000;
export const terminalIdleMs = 5 * 60_000;

export function terminalConfig(profile: TerminalProfile) {
  if (process.env.TERMINAL_LABS_ENABLED?.trim() !== "true") return null;
  const apiKey = process.env.E2B_API_KEY?.trim();
  const template = (profile === "defensive" ? process.env.TERMINAL_DEFENSIVE_TEMPLATE : process.env.TERMINAL_CODING_TEMPLATE)?.trim();
  if (!apiKey || !template || !/^[a-zA-Z0-9][a-zA-Z0-9_:/.-]{2,127}$/.test(template)) return null;
  return { apiKey, template };
}

export function terminalCapacity() {
  const requested = Number(process.env.TERMINAL_LAB_CONCURRENCY || 8);
  return Number.isInteger(requested) && requested >= 1 ? Math.min(20, requested) : 8;
}
