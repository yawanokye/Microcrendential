import { readFile } from "node:fs/promises";
import { join } from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import sharp from "sharp";
import { getStoredFile } from "./render-storage";
import { makeVerificationQr } from "./qr-code";
import type { ProgrammeTranscript } from "./programme-transcript";
import type { ProgrammeCertificate, ProgrammeCertificateSnapshot } from "./programme-credentials";

const navy = rgb(.03, .16, .27), gold = rgb(.73, .55, .20), muted = rgb(.29, .36, .4);
async function fonts(pdf: PDFDocument) { pdf.registerFontkit(fontkit); const root = join(process.cwd(), "public", "fonts"); return { regular: await pdf.embedFont(await readFile(join(root, "DejaVuSans.ttf")), { subset: true }), bold: await pdf.embedFont(await readFile(join(root, "DejaVuSans-Bold.ttf")), { subset: true }), serif: await pdf.embedFont(await readFile(join(root, "DejaVuSerif.ttf")), { subset: true }) }; }
function wrap(text: string, font: PDFFont, size: number, width: number) {
  const lines: string[] = []; let current = "";
  for (const word of text.trim().split(/\s+/)) {
    const candidate = current ? current + " " + word : word;
    if (font.widthOfTextAtSize(candidate, size) <= width) { current = candidate; continue; }
    if (current) { lines.push(current); current = ""; }
    for (const character of word) { if (current && font.widthOfTextAtSize(current + character, size) > width) { lines.push(current); current = character; } else current += character; }
  }
  if (current) lines.push(current); return lines.length ? lines : [""];
}
function centred(page: PDFPage, text: string, font: PDFFont, size: number, y: number, colour = navy) { page.drawText(text, { x: (page.getWidth() - font.widthOfTextAtSize(text, size)) / 2, y, size, font, color: colour }); }
function qr(page: PDFPage, url: string, x: number, y: number, size: number) { const matrix = makeVerificationQr(url), cell = size / (matrix.length + 8); page.drawRectangle({ x, y, width: size, height: size, color: rgb(1, 1, 1) }); matrix.forEach((row, r) => row.forEach((dark, c) => { if (dark) page.drawRectangle({ x: x + (c + 4) * cell, y: y + size - (r + 5) * cell, width: cell + .05, height: cell + .05, color: navy }); })); }

export function transcriptCsv(t: ProgrammeTranscript) { const cell = (value: unknown) => { let s = String(value ?? ""); if (/^[=+@\-\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; return '"' + s.replaceAll('"', '""') + '"'; }; const rows: unknown[][] = [[t.documentType, t.status], ["Learner", t.learnerName, t.studentNumber], ["Programme", t.programmeCode, t.qualificationTitle, "Curriculum", t.curriculumVersion], ["Semester", "Course", "Title", "Credits", "Mark", "Grade", "Grade points", "Quality points", "Earned credits", "Result"]]; for (const term of t.terms) { for (const c of term.courses) rows.push([term.title, c.code, c.title, c.credits, c.mark, c.grade, c.gradePoints, c.qualityPoints, c.earnedCredits, c.status]); rows.push([term.title, "Semester GPA", term.semesterGpa, "Cumulative GPA", term.cumulativeGpa, "Cumulative earned credits", term.cumulativeEarnedCredits]); } rows.push(["Total earned credits", t.earnedCredits], ["Required credits", t.requiredCredits], ["Award reference", t.award?.reference], ["Grading basis", t.gradingNote]); if(t.attemptHistory.length){rows.push(["Released attempt history", "Attempt dates are shown when recorded. The sitting semester is not recorded."]); rows.push(["Course", "Attempt", "Mark", "Result", "Released at"]); for(const a of t.attemptHistory)rows.push([a.courseCode,a.attemptNumber,a.mark,a.passed ? "Passed" : "Not passed",a.markedAt || "Not recorded"]);} return rows.map(r => r.map(cell).join(",")).join("\r\n"); }

export async function createTranscriptPdf(t: ProgrammeTranscript, verificationUrl?: string) {
  const pdf = await PDFDocument.create(), f = await fonts(pdf), width = 841.89, height = 595.28, margin = 38;
  let page: PDFPage, y = 0;
  const newPage = () => { page = pdf.addPage([width, height]); y = height - 38; page.drawText("UNIVERSITY OF CAPE COAST", { x: margin, y, size: 14, font: f.bold, color: navy }); y -= 24; page.drawText("ACADEMIC TRANSCRIPT · " + t.status.toUpperCase(), { x: margin, y, size: 12, font: f.bold, color: navy }); y -= 22; for (const text of [t.qualificationTitle, t.learnerName + " · " + t.studentNumber + " · " + t.cohort, t.programmeCode + " · Curriculum " + t.curriculumVersion + " · " + t.academicUnit]) { for (const line of wrap(text, f.regular, 9, width - margin * 2)) { page.drawText(line, { x: margin, y, size: 9, font: f.regular, color: navy }); y -= 14; } } y -= 9; };
  newPage();
  const columns = [78, 250, 50, 48, 45, 55, 64, 152], labels = ["Course", "Course title", "Credits", "Mark %", "Grade", "Points", "Quality pts", "Result"];
  const row = (values: string[], header = false) => { const lines = values.map((v, i) => wrap(v, header ? f.bold : f.regular, 8, columns[i] - 12)), h = Math.max(...lines.map(x => x.length)) * 11 + 12; if (y - h < 75) { newPage(); row(labels, true); } let x = margin; for (let i = 0; i < columns.length; i++) { page.drawRectangle({ x, y: y - h, width: columns[i], height: h, color: header ? rgb(.92, .95, .97) : rgb(1, 1, 1), borderColor: rgb(.78, .84, .86), borderWidth: .4 }); lines[i].forEach((line, j) => page.drawText(line, { x: x + 6, y: y - 15 - j * 11, font: header ? f.bold : f.regular, size: 8, color: navy })); x += columns[i]; } y -= h; };
  const paragraph = (text: string, bold = false) => { for (const line of wrap(text, bold ? f.bold : f.regular, 9, width - margin * 2)) { if (y < 70) newPage(); page.drawText(line, { x: margin, y, font: bold ? f.bold : f.regular, size: 9, color: navy }); y -= 14; } };
  for (const term of t.terms) {
    if (!term.courses.length) continue;
    if (y < 140) newPage(); paragraph(term.title, true); row(labels, true);
    for (const c of term.courses) row([c.code, c.title, String(c.credits), c.mark === null ? "-" : String(c.mark), c.grade || "-", c.gradePoints === null ? "-" : c.gradePoints.toFixed(2), c.qualityPoints === null ? "-" : c.qualityPoints.toFixed(2), c.status]);
    y -= 12; paragraph("Semester credits " + term.semesterCredits + " | Earned credits " + term.earnedCredits + " | Semester GPA " + (term.semesterGpa === null ? "Not configured / pending" : term.semesterGpa.toFixed(3)) + " | Cumulative GPA " + (term.cumulativeGpa === null ? "Not configured / pending" : term.cumulativeGpa.toFixed(3))); y -= 8;
  }
  paragraph("TOTAL EARNED CREDITS " + t.earnedCredits + " / " + t.requiredCredits + " | RECOGNISED CREDITS " + t.recognisedCredits + " | CGPA " + (t.cumulativeGpa === null ? "Not configured / pending" : t.cumulativeGpa.toFixed(3)), true);
  paragraph(t.gradingNote);
  if (t.gradingBands.length) paragraph("Approved grade bands: " + [...t.gradingBands].sort((a, b) => b.minimum - a.minimum).map(b => b.minimum + "+ = " + b.grade + " (" + b.points + " points)").join("; "));
  if (t.award) paragraph("Award reference: " + t.award.reference + " | Award date: " + t.award.award_date + " | Status: " + t.award.status, true);
  if (t.attemptHistory.length) { paragraph("RELEASED ATTEMPT HISTORY", true); paragraph("The latest released result is used for the configured GPA. Sitting semesters are not recorded in this history."); for (const a of t.attemptHistory) paragraph(a.courseCode + " | Attempt " + a.attemptNumber + " | " + a.mark + "% | " + (a.passed ? "Passed" : "Not passed") + " | Released " + (a.markedAt || "date not recorded")); }
  paragraph("Generated " + t.generatedAt);
  if (verificationUrl && t.certificate?.status === "active") { if (y < 118) newPage(); qr(page!, verificationUrl, margin, y - 68, 60); page!.drawText("Scan to verify the programme award", { x: margin + 82, y: y - 35, size: 9, font: f.regular, color: navy }); y -= 90; }
  for (const [i, p] of pdf.getPages().entries()) p.drawText(t.studentNumber + " | Private academic record | " + t.status + " | " + (i + 1) + "/" + pdf.getPageCount(), { x: margin, y: 25, size: 8, font: f.regular, color: muted });
  return pdf.save();
}

export async function createProgrammeCertificatePdf(c: ProgrammeCertificate, verificationUrl: string) {
  const s = JSON.parse(c.snapshot_json) as ProgrammeCertificateSnapshot;
  const pdf = await PDFDocument.create(), f = await fonts(pdf);
  const page = pdf.addPage([595.28, 841.89]), width = page.getWidth(), height = page.getHeight();
  const isDegree = ["bachelors", "masters", "doctorate"].includes(s.award);
  const ink = rgb(.05, .14, .23), paper = rgb(.997, .996, .982), lightGold = rgb(.81, .70, .45);
  const area = width - 120;
  pdf.setTitle(s.qualificationTitle + " | University of Cape Coast");
  pdf.setSubject("Verifiable academic award");
  pdf.setAuthor("University of Cape Coast");
  page.drawRectangle({ x: 0, y: 0, width, height, color: paper });
  page.drawRectangle({ x: 25, y: 25, width: width - 50, height: height - 50, borderColor: navy, borderWidth: .9 });
  page.drawRectangle({ x: 31, y: 31, width: width - 62, height: height - 62, borderColor: lightGold, borderWidth: .7 });

  function displayBlock(text: string, font: PDFFont, preferredSize: number, y: number, maxLines: number) {
    let size = preferredSize, lines = wrap(text, font, size, area);
    while (lines.length > maxLines && size > 6) { size -= .5; lines = wrap(text, font, size, area); }
    const lineHeight = 1.22 * size;
    lines.forEach((line, index) => centred(page, line, font, size, y - lineHeight * index, ink));
    return y - lineHeight * (lines.length - 1);
  }

  centred(page, "UNIVERSITY OF CAPE COAST", f.serif, 22, 768, ink);
  const logo = await pdf.embedPng(await readFile(join(process.cwd(), "public", "ucc_crest_approved_2026.png")));
  const logoSize = logo.scaleToFit(92, 96);
  page.drawImage(logo, { x: (width - logoSize.width) / 2, y: 643, ...logoSize });
  centred(page, "UCC GROWTH+", f.bold, 8.5, 625, muted);
  centred(page, isDegree ? "DEGREE CERTIFICATE" : "CERTIFICATE OF AWARD", f.bold, 11, 598, ink);
  page.drawLine({ start: { x: width / 2 - 49, y: 580 }, end: { x: width / 2 + 49, y: 580 }, thickness: .75, color: gold });

  centred(page, "This is to certify that", f.serif, 17, 546, ink);
  const afterName = displayBlock(s.learnerName, f.serif, 31, 499, 2);
  centred(page, "having completed the prescribed programme of study", f.serif, 14, afterName - 42, ink);
  centred(page, isDegree ? "has been admitted to the degree of" : "has been awarded the qualification of", f.serif, 14, afterName - 66, ink);
  const afterTitle = displayBlock(s.qualificationTitle, f.bold, 23, afterName - 106, 3);
  displayBlock(s.academicUnit, f.regular, 11, afterTitle - 27, 2);
  const date = new Date(s.awardDate);
  const awardDate = Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Accra" }).format(date) : s.awardDate;
  const dateY = Math.max(225, afterTitle - 63);
  centred(page, "Awarded " + awardDate + " in Cape Coast, Ghana", f.serif, 12, dateY, ink);

  const signature = async (signatory: ProgrammeCertificateSnapshot["provost"], x: number) => {
    const stored = await getStoredFile(signatory.fileKey);
    const image = await pdf.embedPng(await sharp(stored.body).png().toBuffer()), scale = image.scaleToFit(137, 40);
    page.drawImage(image, { x: x - scale.width / 2, y: 174, ...scale });
    page.drawLine({ start: { x: x - 74, y: 169 }, end: { x: x + 74, y: 169 }, color: gold, thickness: .6 });
    const nameSize = Math.min(10, 147 / Math.max(1, f.bold.widthOfTextAtSize(signatory.name, 1)));
    page.drawText(signatory.name, { x: x - f.bold.widthOfTextAtSize(signatory.name, nameSize) / 2, y: 153, size: nameSize, font: f.bold, color: ink });
    wrap(signatory.title, f.regular, 8, 147).slice(0, 2).forEach((line, i) =>
      page.drawText(line, { x: x - f.regular.widthOfTextAtSize(line, 8) / 2, y: 141 - i * 10, size: 8, font: f.regular, color: navy }));
  };
  if (s.academicLead) await signature(s.academicLead, width * .30);
  await signature(s.provost, width * (s.academicLead ? .70 : .50));

  page.drawLine({ start: { x: 58, y: 118 }, end: { x: width - 58, y: 118 }, thickness: .55, color: lightGold });
  qr(page, verificationUrl, 56, 47, 65);
  page.drawText("VERIFY THIS AWARD", { x: 137, y: 101, size: 8.5, font: f.bold, color: ink });
  const verificationLines = [
    c.credential_code + " | " + s.programmeCode + " | Curriculum " + s.curriculumVersion,
    s.credits + " credits | " + s.termCount + " semesters / terms",
    "Approval: " + s.approvalReference + " | Award reference: " + s.awardReference,
  ].flatMap(text => wrap(text, f.regular, 7.5, width - 191));
  verificationLines.slice(0, 6).forEach((line, i) => page.drawText(line, { x: 137, y: 88 - i * 8.5, size: 7.5, font: f.regular, color: muted }));
  return pdf.save();
}
