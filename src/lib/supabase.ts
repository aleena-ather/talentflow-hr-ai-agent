export type CandidateStatus = "New" | "Shortlisted" | "Interview" | "Hired" | "Rejected";

export interface CandidateRecord {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  job_role: string;
  experience_years: number | null;
  linkedin_url: string | null;
  portfolio_url: string | null;
  cover_note: string | null;
  status: CandidateStatus;
  hr_notes: string | null;
  drive_file_id: string | null;
  drive_file_name: string | null;
  drive_file_url: string | null;
  drive_folder_id: string | null;
  cv_mime_type: string | null;
  cv_size_bytes: number | null;
  ai_score: number | null;
  ai_verdict: string | null;
  ai_summary: string | null;
  ai_skills: string[];
  ai_strengths: string[];
  ai_gaps: string[];
  ai_questions: string[];
  ai_model: string | null;
  ai_checked_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface NewCandidateInput {
  full_name: string;
  email: string;
  phone?: string | null;
  job_role: string;
  experience_years?: number | null;
  linkedin_url?: string | null;
  portfolio_url?: string | null;
  cover_note?: string | null;
  status?: CandidateStatus;
  hr_notes?: string | null;
  drive_file_id?: string | null;
  drive_file_name?: string | null;
  drive_file_url?: string | null;
  drive_folder_id?: string | null;
  cv_mime_type?: string | null;
  cv_size_bytes?: number | null;
  ai_score?: number | null;
  ai_verdict?: string | null;
  ai_summary?: string | null;
  ai_skills?: string[];
  ai_strengths?: string[];
  ai_gaps?: string[];
  ai_questions?: string[];
  ai_model?: string | null;
  ai_checked_at?: string | null;
}

export const CANDIDATES_SCHEMA_SQL = `create table if not exists public.candidates (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  phone text,
  job_role text not null,
  experience_years numeric(4, 1) default 0,
  linkedin_url text,
  portfolio_url text,
  cover_note text,
  status text not null default 'New' check (status in ('New', 'Shortlisted', 'Interview', 'Hired', 'Rejected')),
  hr_notes text default '',
  drive_file_id text,
  drive_file_name text,
  drive_file_url text,
  drive_folder_id text,
  cv_mime_type text,
  cv_size_bytes bigint,
  ai_score integer check (ai_score >= 0 and ai_score <= 100),
  ai_verdict text,
  ai_summary text,
  ai_skills jsonb default '[]'::jsonb,
  ai_strengths jsonb default '[]'::jsonb,
  ai_gaps jsonb default '[]'::jsonb,
  ai_questions jsonb default '[]'::jsonb,
  ai_model text,
  ai_checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_candidates_created_at on public.candidates (created_at desc);
create index if not exists idx_candidates_status on public.candidates (status);
create index if not exists idx_candidates_job_role on public.candidates (job_role);

alter table public.candidates enable row level security;`;

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secretKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY environment variables.");
  }
  return { url, secretKey };
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY),
  );
}

interface SupabaseFetchResult<T> {
  data: T | null;
  tableMissing: boolean;
  error: string | null;
}

async function supabaseRest<T>(path: string, init: RequestInit = {}): Promise<SupabaseFetchResult<T>> {
  const { url, secretKey } = getSupabaseConfig();
  const headers = new Headers(init.headers);
  headers.set("apikey", secretKey);
  headers.set("Authorization", `Bearer ${secretKey}`);
  headers.set("User-Agent", "hr-ai-portal-server/1.0");
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!response.ok) {
    const errObj = typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : {};
    const code = String(errObj.code ?? "");
    const message = String(errObj.message ?? response.statusText ?? "Supabase request failed");
    const tableMissing =
      code === "PGRST205" ||
      code === "42P01" ||
      message.includes("Could not find the table") ||
      message.includes("does not exist");
    return {
      data: null,
      tableMissing,
      error: message,
    };
  }

  return {
    data: parsed as T,
    tableMissing: false,
    error: null,
  };
}

function normalizeCandidate(row: CandidateRecord): CandidateRecord {
  return {
    ...row,
    ai_skills: Array.isArray(row.ai_skills) ? row.ai_skills : [],
    ai_strengths: Array.isArray(row.ai_strengths) ? row.ai_strengths : [],
    ai_gaps: Array.isArray(row.ai_gaps) ? row.ai_gaps : [],
    ai_questions: Array.isArray(row.ai_questions) ? row.ai_questions : [],
  };
}

export async function listCandidates(): Promise<{
  candidates: CandidateRecord[];
  tableMissing: boolean;
  error: string | null;
}> {
  const result = await supabaseRest<CandidateRecord[]>("candidates?select=*&order=created_at.desc");
  if (result.error || !result.data) {
    return {
      candidates: [],
      tableMissing: result.tableMissing,
      error: result.error,
    };
  }
  return {
    candidates: result.data.map(normalizeCandidate),
    tableMissing: false,
    error: null,
  };
}

export async function getCandidateById(id: string): Promise<SupabaseFetchResult<CandidateRecord>> {
  const result = await supabaseRest<CandidateRecord[]>(
    `candidates?id=eq.${encodeURIComponent(id)}&select=*&limit=1`,
  );
  if (result.error || !result.data) {
    return { data: null, tableMissing: result.tableMissing, error: result.error };
  }
  const first = result.data[0];
  if (!first) {
    return { data: null, tableMissing: false, error: "Candidate not found" };
  }
  return { data: normalizeCandidate(first), tableMissing: false, error: null };
}

export async function insertCandidate(input: NewCandidateInput): Promise<SupabaseFetchResult<CandidateRecord>> {
  const result = await supabaseRest<CandidateRecord[]>("candidates", {
    method: "POST",
    headers: {
      Prefer: "return=representation",
    },
    body: JSON.stringify(input),
  });
  if (result.error || !result.data?.[0]) {
    return { data: null, tableMissing: result.tableMissing, error: result.error ?? "Failed to insert candidate" };
  }
  return { data: normalizeCandidate(result.data[0]), tableMissing: false, error: null };
}

export async function updateCandidate(
  id: string,
  patch: Partial<NewCandidateInput>,
): Promise<SupabaseFetchResult<CandidateRecord>> {
  const result = await supabaseRest<CandidateRecord[]>(`candidates?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: {
      Prefer: "return=representation",
    },
    body: JSON.stringify({
      ...patch,
      updated_at: new Date().toISOString(),
    }),
  });
  if (result.error || !result.data?.[0]) {
    return { data: null, tableMissing: result.tableMissing, error: result.error ?? "Failed to update candidate" };
  }
  return { data: normalizeCandidate(result.data[0]), tableMissing: false, error: null };
}

export async function deleteCandidate(id: string): Promise<SupabaseFetchResult<{ id: string }>> {
  const result = await supabaseRest<CandidateRecord[]>(`candidates?id=eq.${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: {
      Prefer: "return=representation",
    },
  });
  if (result.error) {
    return { data: null, tableMissing: result.tableMissing, error: result.error };
  }
  return { data: { id }, tableMissing: false, error: null };
}

