import { inflateRawSync } from "node:zlib";

import {
  EXPERIENCE_OPTIONS,
  findJobByTitle,
  formatJobDescriptionForAi,
  QUALIFICATION_OPTIONS,
} from "@/lib/jobs";

export interface GeminiCvEvaluation {
  score: number;
  verdict: "Strong Fit" | "Good Fit" | "Moderate Fit" | "Weak Fit";
  summary: string;
  skills: string[];
  strengths: string[];
  gaps: string[];
  questions: string[];
  model: string;
}

export interface ExtractedCandidateProfile {
  fullName: string;
  email: string;
  phone: string;
  qualification: string;
  fieldOfStudy: string;
  experienceLabel: string;
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

/**
 * Extracts plain text from a DOCX (ZIP archive containing word/document.xml)
 * without external dependencies so DOCX CVs work seamlessly.
 */
function extractDocxText(buffer: Buffer): string {
  const entries: Buffer[] = [];
  let offset = 0;

  while (offset + 30 <= buffer.length) {
    const signature = buffer.readUInt32LE(offset);
    if (signature !== 0x04034b50) break;

    const compressionMethod = buffer.readUInt16LE(offset + 8);
    const compressedSize = buffer.readUInt32LE(offset + 18);
    const fileNameLength = buffer.readUInt16LE(offset + 26);
    const extraFieldLength = buffer.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const nameEnd = nameStart + fileNameLength;
    const dataStart = nameEnd + extraFieldLength;
    const dataEnd = dataStart + compressedSize;

    const fileName = buffer.toString("utf8", nameStart, nameEnd);
    if (dataEnd > buffer.length) break;

    if (fileName === "word/document.xml") {
      const payload = buffer.subarray(dataStart, dataEnd);
      if (compressionMethod === 0) {
        entries.push(payload);
      } else if (compressionMethod === 8) {
        entries.push(inflateRawSync(payload));
      }
      break;
    }

    offset = dataEnd;
  }

  if (entries.length === 0) {
    return "";
  }

  const xml = entries[0].toString("utf8");
  return xml
    .replace(/<\/w:p>/g, "\n")
    .replace(/<w:tab\/>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function buildCvParts(buffer: Buffer, fileName: string, mimeType: string): {
  parts: Array<Record<string, unknown>>;
  cvTextFallback: string;
} {
  const parts: Array<Record<string, unknown>> = [];
  const lowerName = fileName.toLowerCase();
  const isPdf = mimeType === "application/pdf" || lowerName.endsWith(".pdf");
  const isDocx =
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    lowerName.endsWith(".docx");

  let cvTextFallback = "";
  if (isPdf) {
    parts.push({
      inlineData: {
        mimeType: "application/pdf",
        data: buffer.toString("base64"),
      },
    });
  } else if (isDocx) {
    cvTextFallback = extractDocxText(buffer);
    if (!cvTextFallback) {
      cvTextFallback = buffer.toString("utf8").replace(/[^\x20-\x7E\n\r]/g, " ");
    }
  } else {
    cvTextFallback = buffer.toString("utf8");
  }

  return { parts, cvTextFallback };
}

async function callGeminiJson(parts: Array<Record<string, unknown>>): Promise<{
  parsed: Record<string, unknown>;
  model: string;
}> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing in environment variables.");
  }

  const configuredModel = process.env.GEMINI_MODEL?.trim();
  const modelCandidates = Array.from(
    new Set(
      [
        configuredModel,
        "gemini-3.5-flash",
        "gemini-3.1-flash-lite",
        "gemini-3.5-flash-lite",
        "gemini-flash-lite-latest",
      ].filter((m): m is string => Boolean(m)),
    ),
  );

  let rawText: string | undefined;
  let usedModel = modelCandidates[0];
  let lastErrorMessage = "Gemini API request failed.";

  for (const model of modelCandidates) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts }],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: "application/json",
            },
          }),
          signal: AbortSignal.timeout(25000),
          cache: "no-store",
        },
      );

      const payload = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        error?: { message?: string };
      };

      if (!response.ok) {
        lastErrorMessage = payload.error?.message || `Gemini model ${model} failed (${response.status}).`;
        continue;
      }

      const candidateText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!candidateText) {
        lastErrorMessage = `Gemini model ${model} returned an empty response.`;
        continue;
      }

      rawText = candidateText;
      usedModel = model;
      break;
    } catch (err) {
      lastErrorMessage = err instanceof Error ? err.message : `Gemini request error on ${model}.`;
    }
  }

  if (!rawText) {
    throw new Error(lastErrorMessage);
  }

  const cleanedJson = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  return {
    parsed: JSON.parse(cleanedJson) as Record<string, unknown>,
    model: usedModel,
  };
}

function clampScore(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return 50;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function normalizeVerdict(value: unknown, score: number): GeminiCvEvaluation["verdict"] {
  const text = String(value ?? "").trim();
  if (text === "Strong Fit" || text === "Good Fit" || text === "Moderate Fit" || text === "Weak Fit") {
    return text;
  }
  if (score >= 82) return "Strong Fit";
  if (score >= 65) return "Good Fit";
  if (score >= 45) return "Moderate Fit";
  return "Weak Fit";
}

function normalizeStringArray(value: unknown, maxItems: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => String(item ?? "").trim())
    .filter(Boolean)
    .slice(0, maxItems);
}

function matchOption(raw: unknown, allowed: readonly string[]): string {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  const exact = allowed.find((opt) => opt.toLowerCase() === value.toLowerCase());
  if (exact) return exact;
  const partial = allowed.find(
    (opt) => opt.toLowerCase().includes(value.toLowerCase()) || value.toLowerCase().includes(opt.toLowerCase()),
  );
  return partial ?? "";
}

export async function extractCandidateProfileFromCv(params: {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
}): Promise<ExtractedCandidateProfile> {
  const { parts, cvTextFallback } = buildCvParts(params.buffer, params.fileName, params.mimeType);

  const qualificationList = QUALIFICATION_OPTIONS.join(" | ");
  const experienceList = EXPERIENCE_OPTIONS.map((o) => o.label).join(" | ");

  const prompt = [
    "Extract basic contact, education, and experience fields from the uploaded CV so the candidate application form can be auto-filled.",
    cvTextFallback ? `\n=== CV CONTENT ===\n${cvTextFallback.slice(0, 20000)}\n=== END CV ===` : "",
    "",
    "Return ONLY valid JSON matching this exact schema (use empty string \"\" if a field is not found):",
    "{",
    '  "fullName": <candidate full name>,',
    '  "email": <candidate email address>,',
    '  "phone": <candidate phone number>,',
    `  "qualification": <choose the closest exact option from: ${qualificationList}>,`,
    '  "fieldOfStudy": <degree major or field of study, e.g. "Business Analytics", "Computer Science", "Electrical Engineering">,',
    `  "experienceLabel": <choose the closest exact option from: ${experienceList}>`,
    "}",
  ]
    .filter(Boolean)
    .join("\n");

  parts.push({ text: prompt });

  const { parsed } = await callGeminiJson(parts);

  return {
    fullName: String(parsed.fullName ?? "").trim(),
    email: String(parsed.email ?? "").trim(),
    phone: String(parsed.phone ?? "").trim(),
    qualification: matchOption(parsed.qualification, QUALIFICATION_OPTIONS),
    fieldOfStudy: String(parsed.fieldOfStudy ?? "").trim(),
    experienceLabel: matchOption(
      parsed.experienceLabel,
      EXPERIENCE_OPTIONS.map((o) => o.label),
    ),
  };
}

export async function evaluateCvWithGemini(params: {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
  candidateName: string;
  jobRole: string;
  education?: string | null;
  fieldOfStudy?: string | null;
  experienceLabel?: string | null;
  experienceYears?: number | null;
  claimedSkills?: string[];
  coverNote?: string | null;
  customCriteria?: string | null;
}): Promise<GeminiCvEvaluation> {
  const { parts, cvTextFallback } = buildCvParts(params.buffer, params.fileName, params.mimeType);

  const jobOpening = findJobByTitle(params.jobRole);
  const jobDescriptionBlock = jobOpening
    ? formatJobDescriptionForAi(jobOpening)
    : `Target Role: ${params.jobRole}`;

  const prompt = [
    "You are an expert Senior Technical HR Recruiter at a modern technology company.",
    "Evaluate the candidate's uploaded CV strictly against the Job Description below.",
    "",
    "=== JOB DESCRIPTION ===",
    jobDescriptionBlock,
    params.customCriteria ? `Recruiter Custom Criteria: ${params.customCriteria}` : "",
    "",
    "=== APPLICANT SUBMISSION ===",
    `Submitted Name: ${params.candidateName}`,
    params.education ? `Highest Qualification: ${params.education}` : "",
    params.fieldOfStudy ? `Field of Study: ${params.fieldOfStudy}` : "",
    params.experienceLabel
      ? `Submitted Experience: ${params.experienceLabel} (${params.experienceYears ?? 0} years)`
      : `Submitted Experience: ${params.experienceYears ?? 0} years`,
    params.claimedSkills?.length ? `Claimed Skills: ${params.claimedSkills.join(", ")}` : "",
    params.coverNote ? `Applicant Note: ${params.coverNote}` : "",
    cvTextFallback ? `\n=== CV CONTENT ===\n${cvTextFallback.slice(0, 30000)}\n=== END CV ===` : "",
    "",
    "Evaluation Instructions:",
    "1. Verify CV authenticity: check if the CV belongs to the submitted candidate name and matches their claimed education/experience/skills. If the CV belongs to a different person or completely unrelated field, score very low (0-20) and flag it clearly in gaps and summary.",
    "2. Score fairly against the Job Description (education relevance such as Bachelor's in CS/IT/relevant field, experience range including fresh-grad expectations if entry-level, and hands-on skills/projects).",
    "3. Return ONLY valid JSON matching this exact schema:",
    "{",
    '  "score": <integer 0 to 100>,',
    '  "verdict": <"Strong Fit" | "Good Fit" | "Moderate Fit" | "Weak Fit">,',
    '  "summary": <concise 2-3 sentence recruiter assessment covering JD fit, education/experience alignment, and CV verification>,',
    '  "skills": <array of up to 10 key verified skills found in the CV>,',
    '  "strengths": <array of 3 to 5 specific strengths observed in the CV>,',
    '  "gaps": <array of 2 to 4 missing JD requirements, discrepancies, or areas to probe>,',
    '  "questions": <array of 3 tailored interview questions based on this CV and JD>',
    "}",
  ]
    .filter(Boolean)
    .join("\n");

  parts.push({ text: prompt });

  const { parsed, model } = await callGeminiJson(parts);
  const score = clampScore(parsed.score);

  return {
    score,
    verdict: normalizeVerdict(parsed.verdict, score),
    summary: String(parsed.summary ?? "CV evaluated by Gemini AI.").trim(),
    skills: normalizeStringArray(parsed.skills, 10),
    strengths: normalizeStringArray(parsed.strengths, 5),
    gaps: normalizeStringArray(parsed.gaps, 4),
    questions: normalizeStringArray(parsed.questions, 3),
    model,
  };
}
