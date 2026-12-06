import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { evaluateCvWithGemini } from "@/lib/gemini";
import { downloadCvFromDrive } from "@/lib/google-drive";
import { getCandidateById, updateCandidate } from "@/lib/supabase";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const cookieStore = await cookies();
  if (!cookieStore.get("auth_token")?.value) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as { customCriteria?: string };

    const found = await getCandidateById(id);
    if (found.error || !found.data) {
      return NextResponse.json({ success: false, message: found.error || "Candidate not found" }, { status: 404 });
    }

    const candidate = found.data;
    if (!candidate.drive_file_id) {
      return NextResponse.json(
        { success: false, message: "No Google Drive CV file is linked to this candidate." },
        { status: 400 },
      );
    }

    const { buffer, mimeType } = await downloadCvFromDrive(candidate.drive_file_id);
    const aiResult = await evaluateCvWithGemini({
      buffer,
      fileName: candidate.drive_file_name || "cv.pdf",
      mimeType: candidate.cv_mime_type || mimeType,
      candidateName: candidate.full_name,
      jobRole: candidate.job_role,
      experienceYears: candidate.experience_years,
      claimedSkills: candidate.ai_skills,
      coverNote: candidate.cover_note,
      customCriteria: body.customCriteria?.trim() || null,
    });

    const updated = await updateCandidate(id, {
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

    if (updated.error || !updated.data) {
      return NextResponse.json({ success: false, message: updated.error || "Failed to save AI review" }, { status: 500 });
    }

    return NextResponse.json({ success: true, candidate: updated.data });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to run Gemini AI review.",
      },
      { status: 500 },
    );
  }
}
