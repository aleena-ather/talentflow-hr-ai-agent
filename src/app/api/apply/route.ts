import { NextResponse } from "next/server";

import { evaluateCvWithGemini, isGeminiConfigured } from "@/lib/gemini";
import { isGoogleDriveConfigured, uploadCvToDrive } from "@/lib/google-drive";
import { FEATURED_OPENING } from "@/lib/jobs";
import { insertCandidate, isSupabaseConfigured } from "@/lib/supabase";

const MAX_CV_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    if (!isSupabaseConfigured() || !isGoogleDriveConfigured() || !isGeminiConfigured()) {
      return NextResponse.json(
        {
          success: false,
          message: "Portal AI or storage services (Supabase, Google Drive, or Gemini) are not configured.",
        },
        { status: 500 },
      );
    }

    const formData = await request.formData();
    const fullName = String(formData.get("fullName") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const phone = String(formData.get("phone") ?? "").trim() || null;
    const qualification = String(formData.get("qualification") ?? "").trim();
    const fieldOfStudy = String(formData.get("fieldOfStudy") ?? "").trim();
    const experienceLabel = String(formData.get("experienceLabel") ?? "").trim();
    const expRaw = String(formData.get("experienceYears") ?? "").trim();
    const experienceYears = expRaw ? Number(expRaw) : 0;
    const jobRole = String(formData.get("jobRole") ?? FEATURED_OPENING.title).trim() || FEATURED_OPENING.title;

    if (!fullName || !email || !qualification || !fieldOfStudy || !experienceLabel) {
      return NextResponse.json(
        {
          success: false,
          message: "Full name, email, highest qualification, field of study, and years of experience are required.",
        },
        { status: 400 },
      );
    }

    const file = formData.get("cv");
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { success: false, message: "Please upload your CV in PDF format." },
        { status: 400 },
      );
    }

    if (file.size > MAX_CV_SIZE_BYTES) {
      return NextResponse.json({ success: false, message: "CV file size must be 10 MB or less." }, { status: 400 });
    }

    const lowerName = file.name.toLowerCase();
    const isPdf = lowerName.endsWith(".pdf") || file.type === "application/pdf";
    if (!isPdf) {
      return NextResponse.json(
        { success: false, message: "Only PDF (.pdf) CV files are accepted." },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const safeCandidateSlug = fullName.replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 40) || "candidate";
    const safeFileName = `${safeCandidateSlug}_${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]+/g, "_")}`;

    // 1 & 2. Upload PDF CV to Google Drive and evaluate against Job Description with Gemini AI in parallel
    const [driveResult, aiResult] = await Promise.all([
      uploadCvToDrive({
        buffer,
        fileName: safeFileName,
        mimeType: "application/pdf",
      }),
      evaluateCvWithGemini({
        buffer,
        fileName: file.name,
        mimeType: "application/pdf",
        candidateName: fullName,
        jobRole,
        education: qualification,
        fieldOfStudy,
        experienceLabel,
        experienceYears: Number.isFinite(experienceYears) ? experienceYears : 0,
      }),
    ]);

    const structuredSummaryNote = [
      `Highest Qualification: ${qualification}`,
      `Field of Study: ${fieldOfStudy}`,
      `Experience: ${experienceLabel}`,
    ].join(" | ");

    // 3. Save candidate information + Drive link + Gemini AI extraction in Supabase
    const dbResult = await insertCandidate({
      full_name: fullName,
      email,
      phone,
      job_role: jobRole,
      experience_years: Number.isFinite(experienceYears) ? experienceYears : 0,
      cover_note: structuredSummaryNote,
      status: "New",
      drive_file_id: driveResult.fileId,
      drive_file_name: driveResult.fileName,
      drive_file_url: driveResult.webViewLink,
      drive_folder_id: driveResult.folderId,
      cv_mime_type: driveResult.mimeType,
      cv_size_bytes: driveResult.sizeBytes,
      ai_score: aiResult.score,
      ai_verdict: aiResult.verdict,
      ai_summary: aiResult.summary,
      ai_skills: aiResult.skills,
      ai_strengths: aiResult.strengths,
      ai_gaps: aiResult.gaps,
      ai_questions: aiResult.questions,
      ai_model: aiResult.model,
      ai_checked_at: new Date().toISOString(),
    });

    if (dbResult.error || !dbResult.data) {
      return NextResponse.json(
        {
          success: false,
          tableMissing: dbResult.tableMissing,
          message: dbResult.tableMissing
            ? "Database table 'candidates' is not created in Supabase yet."
            : dbResult.error || "Failed to save application to Supabase.",
        },
        { status: 500 },
      );
    }

    // Return clean confirmation only (never expose AI scores or screening details to candidates)
    return NextResponse.json({
      success: true,
      message: "Application Submitted Successfully!",
      candidate: {
        id: dbResult.data.id,
        full_name: dbResult.data.full_name,
        job_role: dbResult.data.job_role,
      },
    });
  } catch (error) {
    console.error("Application submission error:", error);
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to submit application.",
      },
      { status: 500 },
    );
  }
}
