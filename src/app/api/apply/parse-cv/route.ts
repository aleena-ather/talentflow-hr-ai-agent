import { NextResponse } from "next/server";

import { extractCandidateProfileFromCv, isGeminiConfigured } from "@/lib/gemini";

const MAX_CV_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    if (!isGeminiConfigured()) {
      return NextResponse.json(
        { success: false, message: "CV autofill is unavailable right now." },
        { status: 500 },
      );
    }

    const formData = await request.formData();
    const file = formData.get("cv");

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ success: false, message: "Please select a PDF CV file." }, { status: 400 });
    }

    if (file.size > MAX_CV_SIZE_BYTES) {
      return NextResponse.json({ success: false, message: "CV file size must be 10 MB or less." }, { status: 400 });
    }

    const lowerName = file.name.toLowerCase();
    const isPdf = lowerName.endsWith(".pdf") || file.type === "application/pdf";
    if (!isPdf) {
      return NextResponse.json(
        { success: false, message: "Only PDF (.pdf) CV files are supported." },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const profile = await extractCandidateProfileFromCv({
      buffer,
      fileName: file.name,
      mimeType: "application/pdf",
    });

    return NextResponse.json({
      success: true,
      profile,
    });
  } catch (error) {
    console.error("CV parse error:", error);
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Could not extract details from CV.",
      },
      { status: 500 },
    );
  }
}

