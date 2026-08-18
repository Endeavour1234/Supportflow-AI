import path from "node:path";
import pdfParse from "pdf-parse/lib/pdf-parse.js";
import mammoth from "mammoth";

const SECTION_ALIASES: Record<string, string[]> = {
  summary: ["summary", "professional summary", "profile", "objective"],
  skills: ["skills", "technical skills", "core competencies", "technologies"],
  experience: ["experience", "work experience", "professional experience", "employment"],
  education: ["education", "academic background"],
  projects: ["projects", "selected projects", "personal projects"],
  certifications: ["certifications", "licenses", "certificates"],
  achievements: ["achievements", "awards", "honors"],
};

export type ParsedResume = {
  text: string;
  sections: string[];
};

function cleanText(raw: string): string {
  return raw
    .replace(/\u0000/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function detectSections(text: string): string[] {
  const found = new Set<string>();
  const lines = text.split(/\n+/).map((line) => line.trim().toLowerCase());

  for (const line of lines) {
    const normalized = line.replace(/[^a-z ]/g, "").trim();
    for (const [section, aliases] of Object.entries(SECTION_ALIASES)) {
      if (
        aliases.some(
          (alias) =>
            normalized === alias ||
            normalized.startsWith(`${alias}:`) ||
            normalized.startsWith(`${alias} -`),
        )
      ) {
        found.add(section);
      }
    }
  }
  return [...found];
}

export async function extractResumeText(
  filename: string,
  buffer: Buffer,
): Promise<ParsedResume> {
  const extension = path.extname(filename).toLowerCase();
  let rawText = "";

  if (extension === ".pdf") {
    const result = await pdfParse(buffer);
    rawText = result.text;
  } else if (extension === ".docx") {
    const result = await mammoth.extractRawText({ buffer });
    rawText = result.value;
  } else {
    throw new Error("Unsupported file type. Please upload a PDF or DOCX file.");
  }

  const text = cleanText(rawText);
  if (!text) {
    throw new Error(
      "We could not find readable text in that document. Try exporting the resume again as a text-based PDF or DOCX.",
    );
  }

  return { text, sections: detectSections(text) };
}