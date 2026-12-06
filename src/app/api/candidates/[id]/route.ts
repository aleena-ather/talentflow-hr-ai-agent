import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { type CandidateStatus, deleteCandidate, updateCandidate } from "@/lib/supabase";

const VALID_STATUSES: CandidateStatus[] = ["New", "Shortlisted", "Interview", "Hired", "Rejected"];

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const cookieStore = await cookies();
  if (!cookieStore.get("auth_token")?.value) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = (await request.json()) as { status?: CandidateStatus; hr_notes?: string };

  const patch: { status?: CandidateStatus; hr_notes?: string } = {};
  if (body.status !== undefined) {
    if (!VALID_STATUSES.includes(body.status)) {
      return NextResponse.json({ success: false, message: "Invalid candidate status." }, { status: 400 });
    }
    patch.status = body.status;
  }
  if (body.hr_notes !== undefined) {
    patch.hr_notes = String(body.hr_notes);
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ success: false, message: "No fields provided to update." }, { status: 400 });
  }

  const result = await updateCandidate(id, patch);
  if (result.error || !result.data) {
    return NextResponse.json({ success: false, message: result.error || "Update failed" }, { status: 500 });
  }

  return NextResponse.json({ success: true, candidate: result.data });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const cookieStore = await cookies();
  if (!cookieStore.get("auth_token")?.value) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const result = await deleteCandidate(id);
  if (result.error) {
    return NextResponse.json({ success: false, message: result.error }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}

