import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { isGeminiConfigured } from "@/lib/gemini";
import { checkDriveHealth } from "@/lib/google-drive";
import { CANDIDATES_SCHEMA_SQL, isSupabaseConfigured, listCandidates } from "@/lib/supabase";

export async function GET() {
  const cookieStore = await cookies();
  if (!cookieStore.get("auth_token")?.value) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  const supabaseReady = isSupabaseConfigured();
  const geminiReady = isGeminiConfigured();
  const [candidatesResult, driveHealth] = await Promise.all([
    supabaseReady
      ? listCandidates()
      : Promise.resolve({ candidates: [], tableMissing: false, error: "Supabase not configured" }),
    checkDriveHealth(),
  ]);

  return NextResponse.json({
    success: !candidatesResult.error,
    candidates: candidatesResult.candidates,
    tableMissing: candidatesResult.tableMissing,
    error: candidatesResult.error,
    schemaSql: candidatesResult.tableMissing ? CANDIDATES_SCHEMA_SQL : undefined,
    health: {
      supabase: supabaseReady && (!candidatesResult.error || candidatesResult.tableMissing),
      supabaseTableReady: supabaseReady && !candidatesResult.tableMissing && !candidatesResult.error,
      drive: driveHealth.ok,
      driveFolderId: driveHealth.folderId,
      driveError: driveHealth.error,
      gemini: geminiReady,
      geminiModel: process.env.GEMINI_MODEL || "gemini-flash-latest",
    },
  });
}

