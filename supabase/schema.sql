-- Run this SQL once in Supabase Dashboard -> SQL Editor
create table if not exists public.candidates (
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

  -- Google Drive CV metadata (CV files live only in Google Drive)
  drive_file_id text,
  drive_file_name text,
  drive_file_url text,
  drive_folder_id text,
  cv_mime_type text,
  cv_size_bytes bigint,

  -- Gemini AI CV evaluation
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

alter table public.candidates enable row level security;

