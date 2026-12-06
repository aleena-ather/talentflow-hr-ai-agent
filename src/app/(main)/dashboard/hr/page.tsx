import type { Metadata } from "next";

import { isGeminiConfigured } from "@/lib/gemini";
import { checkDriveHealth } from "@/lib/google-drive";
import { CANDIDATES_SCHEMA_SQL, isSupabaseConfigured, listCandidates } from "@/lib/supabase";

import { HrDashboardClient } from "./_components/hr-dashboard-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "AI HR Admin Portal | Candidates & Gemini CV Screening",
  description:
    "Review candidate applications stored in Supabase, access CVs on Google Drive, and inspect Gemini AI screening evaluations.",
  alternates: {
    canonical: "/dashboard/hr",
  },
};

export default async function HrDashboardPage() {
  const supabaseReady = isSupabaseConfigured();
  const geminiReady = isGeminiConfigured();

  const [candidatesResult, driveHealth] = await Promise.all([
    supabaseReady
      ? listCandidates()
      : Promise.resolve({ candidates: [], tableMissing: false, error: "Supabase not configured" }),
    checkDriveHealth(),
  ]);

  return (
    <HrDashboardClient
      initialCandidates={candidatesResult.candidates}
      initialTableMissing={candidatesResult.tableMissing}
      initialError={candidatesResult.error}
      schemaSql={CANDIDATES_SCHEMA_SQL}
      initialHealth={{
        supabase: supabaseReady && (!candidatesResult.error || candidatesResult.tableMissing),
        supabaseTableReady: supabaseReady && !candidatesResult.tableMissing && !candidatesResult.error,
        drive: driveHealth.ok,
        driveFolderId: driveHealth.folderId,
        driveError: driveHealth.error,
        gemini: geminiReady,
        geminiModel: process.env.GEMINI_MODEL || "gemini-flash-latest",
      }}
    />
  );
}

