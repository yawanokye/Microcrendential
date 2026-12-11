import type { LabRecord, LearningLab } from "./learning-labs";
import { WORKSPACE_MAX_FILE_BYTES, workspaceFiles, type WorkspaceFile } from "./coding-workspace-files";

const pythonHeader = `import csv

def number_or_text(value):
    try:
        return int(value)
    except ValueError:
        try:
            return float(value)
        except ValueError:
            return value

with open("data.csv", newline="", encoding="utf-8") as file:
    data = [{key: number_or_text(value) for key, value in row.items()} for row in csv.DictReader(file)]
result = None

`;

export function initialWorkspaceFiles(lab: LearningLab, rows: LabRecord[] = []): WorkspaceFile[] {
  const python = lab.language === "python";
  const text = python
    ? pythonHeader + lab.starterCode + '\n\nif result is not None:\n    print(result)\n'
    : 'import { readFileSync } from "node:fs";\nconst data = JSON.parse(readFileSync(new URL("./data.json", import.meta.url), "utf8"));\n\nasync function programme(data) {\n' +
      lab.starterCode + '\n}\n\nconsole.log(await programme(data));\n';
  return workspaceFiles([
    { name: python ? "main.py" : "main.mjs", text },
    { name: "data.csv", text: lab.dataCsv },
    ...(!python ? [{ name: "data.json", text: JSON.stringify(rows) }] : []),
    { name: "notes.md", text: "# Lab notes\n\n" + (python ? "main.py reads data.csv." : "main.mjs reads data.json. The original data.csv is also supplied.") + "\nRecord your checks and what you learned.\n" },
  ]);
}

export function terminalStarterIssues(lab: LearningLab, rows: LabRecord[]) {
  const bytes = new TextEncoder();
  const issues: string[] = [];
  if (bytes.encode(lab.dataCsv).length > WORKSPACE_MAX_FILE_BYTES) issues.push("Use a starter CSV under 20 KB for the terminal, or switch off the terminal and use the browser lab.");
  if (bytes.encode(lab.starterCode).length > WORKSPACE_MAX_FILE_BYTES - 700) issues.push("Shorten the starter code to under 19 KB for the terminal, or switch off the terminal.");
  if (lab.language === "javascript" && bytes.encode(JSON.stringify(rows)).length > WORKSPACE_MAX_FILE_BYTES) issues.push("Reduce the starter dataset so that its JSON copy fits the terminal, or use the browser lab.");
  return issues;
}
