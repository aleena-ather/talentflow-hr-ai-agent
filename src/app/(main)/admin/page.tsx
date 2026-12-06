import { Suspense } from "react";

import type { Metadata } from "next";

import { HrDashboardClient } from "@/app/(main)/dashboard/hr/_components/hr-dashboard-client";
import { isGeminiConfigured } from "@/lib/gemini";
import { checkDriveHealth } from "@/lib/google-drive";
import { CANDIDATES_SCHEMA_SQL, isSupabaseConfigured, listCandidates } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "TalentFlow | Recruitment Overview",
  description:
    "Track applicants and review AI-powered candidate matches stored in Supabase with Google Drive CV archiving.",
  alternates: {
    canonical: "/admin",
  },
};

export default async function AdminPortalPage() {
  const supabaseReady = isSupabaseConfigured();
  const geminiReady = isGeminiConfigured();

  const [candidatesResult, driveHealth] = await Promise.all([
    supabaseReady
      ? listCandidates()
      : Promise.resolve({ candidates: [], tableMissing: false, error: "Supabase not configured" }),
    checkDriveHealth(),
  ]);

  return (
    <Suspense fallback={null}>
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
    </Suspense>
  );
}
