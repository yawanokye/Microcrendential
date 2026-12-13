import { extractReadableContent } from "./document-content";
import { hasExecutableSignature } from "./file-security";
import { getStoredFile, putStoredFile } from "./render-storage";

export const MAX_ESSAY_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_ASSESSMENT_UPLOAD_BYTES = 20 * 1024 * 1024;

type EssayEvidence = { kind: "assessment_file"; key: string; name: string };
export function essayEvidence(value: unknown): EssayEvidence | null {
  const item = value as Partial<EssayEvidence> | null;
  return item?.kind === "assessment_file" && typeof item.key === "string" && item.key.startsWith("assessment-essays/") && typeof item.name === "string"
    ? item as EssayEvidence : null;
}

const typeFor = (name: string) => name.toLowerCase().endsWith(".pdf") ? "application/pdf" :
  name.toLowerCase().endsWith(".docx") ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" :
  name.toLowerCase().endsWith(".txt") ? "text/plain" : "";

export async function validateEssayFile(file: File, needsReadableText: boolean) {
  const type = typeFor(file.name);
  if (!file.size || file.size > MAX_ESSAY_UPLOAD_BYTES || !type || await hasExecutableSignature(file)) {
    throw new Error("Upload a PDF, DOCX or TXT response, up to 5 MB.");
  }
  const body = Buffer.from(await file.arrayBuffer());
  if (type === "application/pdf" && body.subarray(0, 5).toString() !== "%PDF-" || type.endsWith(".document") && body.subarray(0, 2).toString() !== "PK"
    || type === "text/plain" && body.includes(0)) throw new Error("The uploaded essay does not match its file format.");
  if (needsReadableText) {
    let text = "";
    try { text = extractReadableContent(body, file.name, type).text.trim(); } catch {}
    if (!text) throw new Error("Automatic marking needs readable text. Upload a searchable PDF, a DOCX or a TXT file.");
    if (text.length > 80_000) throw new Error("Shorten the essay to 80,000 characters or fewer so the entire response can be graded.");
  }
  return type;
}

export async function storeEssayFile(file: File, type: string, ownerEmail: string): Promise<EssayEvidence> {
  const name = file.name.slice(0, 240);
  const key = await putStoredFile("assessment-essays", file, { contentType: type, originalName: name, ownerEmail, evidenceKind: "assessment-essay" });
  return { kind: "assessment_file", key, name };
}

export async function essayTextForMarking(value: EssayEvidence, ownerEmail: string) {
  const { body, metadata } = await getStoredFile(value.key);
  if (metadata.ownerEmail !== ownerEmail || metadata.evidenceKind !== "assessment-essay") throw new Error("Essay evidence does not belong to this learner.");
  const text = extractReadableContent(body, metadata.originalName, metadata.contentType).text.trim();
  if (!text || text.length > 80_000) throw new Error("The uploaded essay needs facilitator marking.");
  return text;
}
