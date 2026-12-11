import { z } from "zod";
import { rejectCrossSiteMutation } from "@/lib/request-security";
import { requireActiveProfile } from "@/lib/accounts";
import { pilotScopeLimit, readPilotScope, savePilotScope } from "@/lib/pilot-offerings";

export const dynamic = "force-dynamic";

const selection = z.object({
  kind: z.enum(["course", "programme"]),
  code: z.string().trim().min(1).max(100),
  version: z.number().int().min(1),
});
const update = z.object({ selected: z.array(selection).max(pilotScopeLimit) });
const headers = { "cache-control": "no-store" };

export async function GET() {
  const account = await requireActiveProfile(["admin"]);
  if (account.error) return account.error;
  return Response.json(readPilotScope(), { headers });
}

export async function POST(request: Request) {
  const originError = rejectCrossSiteMutation(request);
  if (originError) return originError;
  const account = await requireActiveProfile(["admin"]);
  if (account.error || !account.profile) return account.error;
  const value: unknown = await request.json().catch(() => null);
  const parsed = update.safeParse(value);
  if (!parsed?.success) return Response.json({ error: "Choose up to twelve current pilot offerings." }, { status: 400, headers });
  if (!savePilotScope(account.profile.email, parsed.data.selected)) return Response.json({ error: "An offering changed or was selected twice. Refresh the candidates and try again." }, { status: 409, headers });
  return Response.json(readPilotScope(), { headers });
}
