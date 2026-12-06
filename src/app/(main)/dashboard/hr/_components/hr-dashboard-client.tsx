"use client";

import * as React from "react";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Database,
  ExternalLink,
  FileText,
  HardDrive,
  Link2,
  RefreshCw,
  Search,
  Sparkles,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { FEATURED_OPENING } from "@/lib/jobs";
import type { CandidateRecord, CandidateStatus } from "@/lib/supabase";
import { getInitials } from "@/lib/utils";

export interface HrHealthStatus {
  supabase: boolean;
  supabaseTableReady: boolean;
  drive: boolean;
  driveFolderId?: string;
  driveError?: string;
  gemini: boolean;
  geminiModel: string;
}

interface HrDashboardClientProps {
  initialCandidates: CandidateRecord[];
  initialTableMissing: boolean;
  initialError: string | null;
  schemaSql: string;
  initialHealth: HrHealthStatus;
}

type StatusBucket = "Pending" | "Shortlisted" | "Rejected";

const activityChartConfig = {
  applications: {
    label: "Applications",
    color: "#2563EB",
  },
} satisfies ChartConfig;

const statusChartConfig = {
  Pending: {
    label: "Pending Review",
    color: "#F59E0B",
  },
  Shortlisted: {
    label: "Shortlisted",
    color: "#10B981",
  },
  Rejected: {
    label: "Rejected",
    color: "#EF4444",
  },
} satisfies ChartConfig;

const AVATAR_PALETTES = [
  "bg-emerald-100 text-emerald-700",
  "bg-blue-100 text-blue-700",
  "bg-violet-100 text-violet-700",
  "bg-rose-100 text-rose-700",
  "bg-amber-100 text-amber-700",
];

function getAvatarTone(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return AVATAR_PALETTES[Math.abs(hash) % AVATAR_PALETTES.length];
}

function getStatusBucket(status: CandidateStatus): StatusBucket {
  if (status === "Shortlisted" || status === "Hired") return "Shortlisted";
  if (status === "Rejected") return "Rejected";
  return "Pending";
}

function getStatusPillClass(bucket: StatusBucket): string {
  if (bucket === "Shortlisted") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (bucket === "Rejected") return "border-red-200 bg-red-50 text-red-700";
  return "border-amber-200 bg-amber-50 text-amber-700";
}

function getScoreBarClass(score: number | null): string {
  if (score === null) return "[&>div]:bg-slate-300";
  if (score >= 75) return "[&>div]:bg-emerald-500";
  if (score >= 50) return "[&>div]:bg-amber-500";
  return "[&>div]:bg-red-500";
}

function isWithinLastDays(isoDate: string, days: number): boolean {
  const created = new Date(isoDate).getTime();
  if (Number.isNaN(created)) return false;
  return Date.now() - created <= days * 24 * 60 * 60 * 1000;
}

function buildWeeklyActivityData(candidates: CandidateRecord[]) {
  if (candidates.length === 0) return [];

  const now = new Date();
  const buckets: Array<{ label: string; start: number; end: number; applications: number }> = [];

  for (let w = 3; w >= 0; w--) {
    const endDate = new Date(now);
    endDate.setHours(23, 59, 59, 999);
    endDate.setDate(now.getDate() - w * 7);

    const startDate = new Date(endDate);
    startDate.setHours(0, 0, 0, 0);
    startDate.setDate(endDate.getDate() - 6);

    const fmt = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    buckets.push({
      label: `${fmt(startDate)} – ${fmt(endDate)}`,
      start: startDate.getTime(),
      end: endDate.getTime(),
      applications: 0,
    });
  }

  for (const candidate of candidates) {
    const ts = new Date(candidate.created_at).getTime();
    if (Number.isNaN(ts)) continue;
    for (const bucket of buckets) {
      if (ts >= bucket.start && ts <= bucket.end) {
        bucket.applications += 1;
        break;
      }
    }
  }

  return buckets.map(({ label, applications }) => ({ label, applications }));
}

function MiniSparkline({ stroke }: { stroke: string }) {
  return (
    <svg viewBox="0 0 64 24" className="h-6 w-14 shrink-0" fill="none" aria-hidden="true">
      <path
        d="M2 18 C12 16, 18 10, 28 13 C38 16, 46 6, 62 4"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function HrDashboardClient({
  initialCandidates,
  initialTableMissing,
  initialError,
  schemaSql,
  initialHealth,
}: HrDashboardClientProps) {
  const searchParams = useSearchParams();
  const activeView = searchParams.get("view") ?? "overview";

  const [candidates, setCandidates] = React.useState<CandidateRecord[]>(initialCandidates);
  const [tableMissing, setTableMissing] = React.useState(initialTableMissing);
  const [loadError, setLoadError] = React.useState<string | null>(initialError);
  const [health, setHealth] = React.useState<HrHealthStatus>(initialHealth);

  const [searchQuery, setSearchQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("All");
  const [jobFilter, setJobFilter] = React.useState<string>("All");
  const [refreshing, setRefreshing] = React.useState(false);

  const [selectedCandidate, setSelectedCandidate] = React.useState<CandidateRecord | null>(null);
  const [customCriteria, setCustomCriteria] = React.useState("");
  const [notesDraft, setNotesDraft] = React.useState("");
  const [reanalyzingId, setReanalyzingId] = React.useState<string | null>(null);
  const [savingNotes, setSavingNotes] = React.useState(false);

  React.useEffect(() => {
    if (activeView === "shortlisted") {
      setStatusFilter("Shortlisted");
    } else if (activeView === "rejected") {
      setStatusFilter("Rejected");
    } else if (activeView === "overview" || activeView === "candidates") {
      setStatusFilter("All");
    }
  }, [activeView]);

  React.useEffect(() => {
    if (selectedCandidate) {
      setNotesDraft(selectedCandidate.hr_notes ?? "");
      setCustomCriteria("");
    }
  }, [selectedCandidate]);

  const refreshData = async () => {
    setRefreshing(true);
    try {
      const response = await fetch("/api/candidates", { cache: "no-store" });
      const data = (await response.json()) as {
        candidates?: CandidateRecord[];
        tableMissing?: boolean;
        error?: string | null;
        health?: HrHealthStatus;
      };
      if (data.candidates) setCandidates(data.candidates);
      if (typeof data.tableMissing === "boolean") setTableMissing(data.tableMissing);
      setLoadError(data.error ?? null);
      if (data.health) setHealth(data.health);
      toast.success("Recruitment data refreshed");
    } catch {
      toast.error("Failed to refresh candidate data");
    } finally {
      setRefreshing(false);
    }
  };

  const copyApplyLink = async () => {
    const url = `${window.location.origin}/`;
    await navigator.clipboard.writeText(url);
    toast.success(`Copied application link: ${url}`);
  };

  const copySchemaSql = async () => {
    await navigator.clipboard.writeText(schemaSql);
    toast.success("Copied Supabase SQL schema to clipboard");
  };

  const handleStatusChange = async (candidateId: string, newStatus: CandidateStatus) => {
    const previous = candidates;
    setCandidates((prev) => prev.map((c) => (c.id === candidateId ? { ...c, status: newStatus } : c)));
    if (selectedCandidate?.id === candidateId) {
      setSelectedCandidate((prev) => (prev ? { ...prev, status: newStatus } : null));
    }

    try {
      const res = await fetch(`/api/candidates/${candidateId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = (await res.json()) as { success?: boolean; candidate?: CandidateRecord; message?: string };
      if (!res.ok || !data.success || !data.candidate) {
        throw new Error(data.message || "Status update failed");
      }
      toast.success(`Candidate marked as ${newStatus}`);
    } catch (err) {
      setCandidates(previous);
      toast.error(err instanceof Error ? err.message : "Failed to update status");
    }
  };

  const handleSaveNotes = async () => {
    if (!selectedCandidate) return;
    setSavingNotes(true);
    try {
      const res = await fetch(`/api/candidates/${selectedCandidate.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hr_notes: notesDraft }),
      });
      const data = (await res.json()) as { success?: boolean; candidate?: CandidateRecord; message?: string };
      if (!res.ok || !data.success || !data.candidate) {
        throw new Error(data.message || "Failed to save notes");
      }
      const updated = data.candidate;
      setCandidates((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setSelectedCandidate(updated);
      toast.success("Recruiter notes saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save notes");
    } finally {
      setSavingNotes(false);
    }
  };

  const handleRerunGemini = async (candidateId: string) => {
    setReanalyzingId(candidateId);
    try {
      const res = await fetch(`/api/candidates/${candidateId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customCriteria }),
      });
      const data = (await res.json()) as { success?: boolean; candidate?: CandidateRecord; message?: string };
      if (!res.ok || !data.success || !data.candidate) {
        throw new Error(data.message || "Gemini re-evaluation failed");
      }
      const updated = data.candidate;
      setCandidates((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      if (selectedCandidate?.id === updated.id) {
        setSelectedCandidate(updated);
      }
      toast.success(`AI Match Score updated: ${updated.ai_score ?? 0}%`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to re-run Gemini AI review");
    } finally {
      setReanalyzingId(null);
    }
  };

  // Dynamic KPIs from Supabase
  const totalApplicants = candidates.length;
  const totalThisWeek = candidates.filter((c) => isWithinLastDays(c.created_at, 7)).length;

  const topMatches = candidates.filter((c) => (c.ai_score ?? 0) >= 80);
  const topMatchesThisWeek = topMatches.filter((c) => isWithinLastDays(c.created_at, 7)).length;

  const shortlisted = candidates.filter((c) => getStatusBucket(c.status) === "Shortlisted");
  const shortlistedThisWeek = shortlisted.filter((c) => isWithinLastDays(c.created_at, 7)).length;

  const pending = candidates.filter((c) => getStatusBucket(c.status) === "Pending");
  const rejected = candidates.filter((c) => getStatusBucket(c.status) === "Rejected");

  const pendingShare = totalApplicants > 0 ? Math.round((pending.length / totalApplicants) * 100) : 0;

  const activityData = React.useMemo(() => buildWeeklyActivityData(candidates), [candidates]);

  const statusChartData = React.useMemo(
    () => [
      {
        name: "Pending",
        label: "Pending Review",
        value: pending.length,
        pct: totalApplicants > 0 ? Math.round((pending.length / totalApplicants) * 100) : 0,
        fill: "#F59E0B",
        dotClass: "bg-amber-500",
      },
      {
        name: "Shortlisted",
        label: "Shortlisted",
        value: shortlisted.length,
        pct: totalApplicants > 0 ? Math.round((shortlisted.length / totalApplicants) * 100) : 0,
        fill: "#10B981",
        dotClass: "bg-emerald-500",
      },
      {
        name: "Rejected",
        label: "Rejected",
        value: rejected.length,
        pct: totalApplicants > 0 ? Math.round((rejected.length / totalApplicants) * 100) : 0,
        fill: "#EF4444",
        dotClass: "bg-red-500",
      },
    ],
    [pending.length, shortlisted.length, rejected.length, totalApplicants],
  );

  const uniqueJobs = React.useMemo(
    () => Array.from(new Set(candidates.map((c) => c.job_role).filter(Boolean))).sort(),
    [candidates],
  );

  // Ranked Candidates sorted strictly descending by AI Match Score
  const rankedCandidates = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...candidates]
      .filter((c) => {
        const bucket = getStatusBucket(c.status);
        if (statusFilter !== "All" && bucket !== statusFilter) return false;
        if (jobFilter !== "All" && c.job_role !== jobFilter) return false;
        if (!q) return true;
        const haystack = [c.full_name, c.email, c.job_role, ...(c.ai_skills ?? [])].join(" ").toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => {
        const scoreDiff = (b.ai_score ?? -1) - (a.ai_score ?? -1);
        if (scoreDiff !== 0) return scoreDiff;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
  }, [candidates, searchQuery, statusFilter, jobFilter]);

  const dateWindowLabel = React.useMemo(() => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 28);
    const fmt = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    return `${fmt(start)} – ${fmt(end)}`;
  }, []);

  if (activeView === "settings") {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-semibold text-2xl tracking-tight text-slate-900">Portal Settings</h1>
            <p className="text-sm text-slate-500">
              Manage TalentFlow integrations, active job opening, and candidate application links.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={refreshData} disabled={refreshing}>
            <RefreshCw className={`mr-1.5 size-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Check Connections
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="border-slate-200/80 bg-white shadow-xs">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-slate-700">Supabase Database</CardTitle>
                <Database className="size-4 text-blue-600" />
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <Badge variant={health.supabaseTableReady ? "secondary" : "destructive"}>
                {health.supabaseTableReady ? "Connected & Ready" : "Setup Needed"}
              </Badge>
              <p className="text-xs text-slate-500">Stores candidate profiles, statuses, and AI evaluation reports.</p>
            </CardContent>
          </Card>

          <Card className="border-slate-200/80 bg-white shadow-xs">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-slate-700">Google Drive Storage</CardTitle>
                <HardDrive className="size-4 text-emerald-600" />
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <Badge variant={health.drive ? "secondary" : "destructive"}>
                {health.drive ? "Connected" : "Connection Issue"}
              </Badge>
              <p className="text-xs text-slate-500">
                Uploaded PDF CVs are stored in Google Drive{health.driveFolderId ? ` (Folder ready)` : ""}.
              </p>
            </CardContent>
          </Card>

          <Card className="border-slate-200/80 bg-white shadow-xs">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-slate-700">Gemini AI Screening</CardTitle>
                <Sparkles className="size-4 text-amber-500" />
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <Badge variant={health.gemini ? "secondary" : "destructive"}>
                {health.gemini ? `Active (${health.geminiModel})` : "Missing Key"}
              </Badge>
              <p className="text-xs text-slate-500">Scores incoming PDF CVs against the active Job Description.</p>
            </CardContent>
          </Card>
        </div>

        <Card className="border-slate-200/80 bg-white shadow-xs">
          <CardHeader>
            <CardTitle className="text-base text-slate-900">Active Job Opening</CardTitle>
            <CardDescription>Publicly displayed on TalentFlow Careers and used for AI screening</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
              <div className="font-semibold text-slate-900">{FEATURED_OPENING.title}</div>
              <p className="mt-1 text-sm text-slate-600">{FEATURED_OPENING.summary}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {FEATURED_OPENING.recommendedSkills.map((skill) => (
                  <Badge key={skill} variant="outline" className="bg-white text-xs">
                    {skill}
                  </Badge>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={copyApplyLink}>
                <Link2 className="mr-1.5 size-3.5" />
                Copy Public Application URL
              </Button>
              <Button asChild size="sm" className="bg-[#0B2622] text-white hover:bg-[#123B35]">
                <Link href="/" target="_blank" rel="noreferrer">
                  Open Public Portal
                  <ExternalLink className="ml-1.5 size-3.5" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Dashboard Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-semibold text-2xl tracking-tight text-slate-900 sm:text-[26px]">Recruitment Overview</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Track applicants and review AI-powered candidate matches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-2xs">
            <Calendar className="size-3.5 text-slate-400" />
            <span>{dateWindowLabel}</span>
          </div>
          <Button
            size="icon-sm"
            variant="outline"
            onClick={refreshData}
            disabled={refreshing}
            className="border-slate-200 bg-white text-slate-600"
            title="Refresh data"
          >
            <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* Supabase Setup Alert (if table hasn't been created) */}
      {tableMissing && (
        <Alert variant="destructive">
          <AlertTriangle className="size-4" />
          <AlertTitle>Supabase &quot;candidates&quot; Table Setup Required</AlertTitle>
          <AlertDescription className="mt-2 space-y-3">
            <p>
              Run <code>supabase/schema.sql</code> once in Supabase SQL Editor, then click Re-check.
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={copySchemaSql}>
                <Copy className="mr-1.5 size-3.5" />
                Copy SQL Schema
              </Button>
              <Button size="sm" variant="outline" onClick={refreshData} disabled={refreshing}>
                Re-check Table
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {!tableMissing && loadError && (
        <Alert variant="destructive">
          <AlertTriangle className="size-4" />
          <AlertTitle>Connection Warning</AlertTitle>
          <AlertDescription>{loadError}</AlertDescription>
        </Alert>
      )}

      {/* 4 Analytics KPI Cards (shown on Overview) */}
      {activeView === "overview" && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {/* Total Applicants */}
            <Card className="rounded-2xl border-slate-200/70 bg-white shadow-xs">
              <CardContent className="flex items-center justify-between gap-3 p-5">
                <div className="flex items-start gap-3.5">
                  <div className="grid size-10 shrink-0 place-items-center rounded-full bg-blue-50 text-blue-600">
                    <Users className="size-5" />
                  </div>
                  <div>
                    <div className="text-xs font-medium text-slate-500">Total Applicants</div>
                    <div className="mt-0.5 font-semibold text-2xl tabular-nums text-slate-900">
                      {totalApplicants}
                    </div>
                    <div className="mt-1 text-xs font-medium text-blue-600">+{totalThisWeek} this week</div>
                  </div>
                </div>
                <MiniSparkline stroke="#2563EB" />
              </CardContent>
            </Card>

            {/* Top Matches */}
            <Card className="rounded-2xl border-slate-200/70 bg-white shadow-xs">
              <CardContent className="flex items-center justify-between gap-3 p-5">
                <div className="flex items-start gap-3.5">
                  <div className="grid size-10 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                    <Trophy className="size-5" />
                  </div>
                  <div>
                    <div className="text-xs font-medium text-slate-500">Top Matches</div>
                    <div className="mt-0.5 font-semibold text-2xl tabular-nums text-slate-900">
                      {topMatches.length}
                    </div>
                    <div className="mt-1 text-xs font-medium text-emerald-600">
                      +{topMatchesThisWeek} this week (80%+)
                    </div>
                  </div>
                </div>
                <MiniSparkline stroke="#10B981" />
              </CardContent>
            </Card>

            {/* Shortlisted */}
            <Card className="rounded-2xl border-slate-200/70 bg-white shadow-xs">
              <CardContent className="flex items-center justify-between gap-3 p-5">
                <div className="flex items-start gap-3.5">
                  <div className="grid size-10 shrink-0 place-items-center rounded-full bg-green-50 text-green-600">
                    <CheckCircle2 className="size-5" />
                  </div>
                  <div>
                    <div className="text-xs font-medium text-slate-500">Shortlisted</div>
                    <div className="mt-0.5 font-semibold text-2xl tabular-nums text-slate-900">
                      {shortlisted.length}
                    </div>
                    <div className="mt-1 text-xs font-medium text-green-600">+{shortlistedThisWeek} this week</div>
                  </div>
                </div>
                <MiniSparkline stroke="#16A34A" />
              </CardContent>
            </Card>

            {/* Pending Review */}
            <Card className="rounded-2xl border-slate-200/70 bg-white shadow-xs">
              <CardContent className="flex items-center justify-between gap-3 p-5">
                <div className="flex items-start gap-3.5">
                  <div className="grid size-10 shrink-0 place-items-center rounded-full bg-amber-50 text-amber-500">
                    <Clock className="size-5" />
                  </div>
                  <div>
                    <div className="text-xs font-medium text-slate-500">Pending Review</div>
                    <div className="mt-0.5 font-semibold text-2xl tabular-nums text-slate-900">{pending.length}</div>
                    <div className="mt-1 text-xs font-medium text-amber-600">{pendingShare}% of total</div>
                  </div>
                </div>
                <MiniSparkline stroke="#F59E0B" />
              </CardContent>
            </Card>
          </div>

          {/* Analytics Section: Applicant Activity Line Chart + Candidate Status Doughnut Chart */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Applicant Activity */}
            <Card className="rounded-2xl border-slate-200/70 bg-white shadow-xs lg:col-span-7">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold text-slate-900">Applicant Activity</CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Number of applications over the last 4 weeks
                </CardDescription>
              </CardHeader>
              <CardContent>
                {totalApplicants > 0 ? (
                  <ChartContainer config={activityChartConfig} className="h-56 w-full">
                    <AreaChart data={activityData} margin={{ top: 12, right: 12, left: -16, bottom: 0 }}>
                      <defs>
                        <linearGradient id="talentflowActivityFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#2563EB" stopOpacity={0.22} />
                          <stop offset="95%" stopColor="#2563EB" stopOpacity={0.01} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid vertical={false} stroke="#E2E8F0" strokeDasharray="3 3" />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} stroke="#64748B" />
                      <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} stroke="#64748B" />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Area
                        type="monotone"
                        dataKey="applications"
                        stroke="#2563EB"
                        strokeWidth={2.5}
                        fill="url(#talentflowActivityFill)"
                        dot={{ r: 3.5, fill: "#2563EB", strokeWidth: 2, stroke: "#FFFFFF" }}
                        activeDot={{ r: 5 }}
                      />
                    </AreaChart>
                  </ChartContainer>
                ) : (
                  <div className="flex h-56 flex-col items-center justify-center gap-2 text-center text-slate-400">
                    <Users className="size-8 opacity-40" />
                    <p className="text-sm">No applications submitted yet.</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Candidate Status Doughnut */}
            <Card className="rounded-2xl border-slate-200/70 bg-white shadow-xs lg:col-span-5">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold text-slate-900">Candidate Status</CardTitle>
                <CardDescription className="text-xs text-slate-500">Current application distribution</CardDescription>
              </CardHeader>
              <CardContent>
                {totalApplicants > 0 ? (
                  <div className="flex flex-col items-center gap-4 sm:flex-row">
                    <div className="relative h-52 w-52 shrink-0">
                      <ChartContainer config={statusChartConfig} className="h-52 w-52">
                        <PieChart>
                          <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                          <Pie
                            data={statusChartData}
                            dataKey="value"
                            nameKey="label"
                            innerRadius={56}
                            outerRadius={80}
                            paddingAngle={3}
                            strokeWidth={0}
                          >
                            {statusChartData.map((entry) => (
                              <Cell key={entry.name} fill={entry.fill} />
                            ))}
                          </Pie>
                        </PieChart>
                      </ChartContainer>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                        <span className="font-semibold text-2xl tabular-nums text-slate-900">{totalApplicants}</span>
                        <span className="text-xs text-slate-500">Total</span>
                      </div>
                    </div>

                    <div className="w-full flex-1 space-y-3">
                      {statusChartData.map((item) => (
                        <div key={item.name} className="flex items-center justify-between text-sm">
                          <div className="flex items-center gap-2">
                            <span className={`size-2.5 rounded-full ${item.dotClass}`} />
                            <span className="text-slate-700">{item.label}</span>
                          </div>
                          <div className="flex items-center gap-3 tabular-nums">
                            <span className="font-semibold text-slate-900">{item.value}</span>
                            <span className="w-9 text-right text-xs text-slate-400">{item.pct}%</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex h-52 flex-col items-center justify-center gap-2 text-center text-slate-400">
                    <Clock className="size-8 opacity-40" />
                    <p className="text-sm">Status chart will appear once candidates apply.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {/* Ranked Candidates Table */}
      <Card className="rounded-2xl border-slate-200/70 bg-white shadow-xs">
        <CardHeader className="gap-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle className="text-lg font-semibold text-slate-900">Top Matching Candidates</CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Ranked by AI match score • Showing {rankedCandidates.length} of {totalApplicants} applicants
              </CardDescription>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative w-full sm:w-60">
                <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  placeholder="Search candidates..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="border-slate-200 bg-slate-50/50 pl-8 text-sm"
                />
              </div>

              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full border-slate-200 bg-white text-sm sm:w-40">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Statuses</SelectItem>
                  <SelectItem value="Pending">Pending Review</SelectItem>
                  <SelectItem value="Shortlisted">Shortlisted</SelectItem>
                  <SelectItem value="Rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>

              <Select value={jobFilter} onValueChange={setJobFilter}>
                <SelectTrigger className="w-full border-slate-200 bg-white text-sm sm:w-48">
                  <SelectValue placeholder="All Jobs" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Jobs</SelectItem>
                  {uniqueJobs.map((role) => (
                    <SelectItem key={role} value={role}>
                      {role}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-slate-200/80">
            <Table>
              <TableHeader className="bg-slate-50/70">
                <TableRow>
                  <TableHead className="w-12 text-xs font-medium text-slate-500">#</TableHead>
                  <TableHead className="text-xs font-medium text-slate-500">Candidate</TableHead>
                  <TableHead className="text-xs font-medium text-slate-500">Applied For</TableHead>
                  <TableHead className="w-48 text-xs font-medium text-slate-500">AI Match Score</TableHead>
                  <TableHead className="text-xs font-medium text-slate-500">Status</TableHead>
                  <TableHead className="text-right text-xs font-medium text-slate-500">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rankedCandidates.length > 0 ? (
                  rankedCandidates.map((candidate, index) => {
                    const bucket = getStatusBucket(candidate.status);
                    const score = candidate.ai_score;
                    return (
                      <TableRow key={candidate.id} className="hover:bg-slate-50/60">
                        <TableCell className="font-mono text-xs text-slate-500">{index + 1}</TableCell>

                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="size-9 rounded-full">
                              <AvatarFallback className={`text-xs font-semibold ${getAvatarTone(candidate.full_name)}`}>
                                {getInitials(candidate.full_name)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <div className="truncate font-medium text-sm text-slate-900">{candidate.full_name}</div>
                              <div className="truncate text-xs text-slate-500">{candidate.email}</div>
                            </div>
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="max-w-60 truncate text-sm text-slate-700">{candidate.job_role}</div>
                          <div className="text-[11px] text-slate-400">
                            {new Date(candidate.created_at).toLocaleDateString()}
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold tabular-nums text-slate-900">
                                {score !== null ? `${score}%` : "Pending"}
                              </span>
                            </div>
                            <Progress value={score ?? 0} className={`h-2 bg-slate-100 ${getScoreBarClass(score)}`} />
                          </div>
                        </TableCell>

                        <TableCell>
                          <Badge variant="outline" className={getStatusPillClass(bucket)}>
                            {bucket === "Pending" ? "Pending" : bucket}
                          </Badge>
                        </TableCell>

                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {candidate.drive_file_url && (
                              <Button
                                asChild
                                size="sm"
                                variant="outline"
                                className="h-8 border-slate-200 bg-white px-2.5 text-xs text-slate-700"
                              >
                                <a href={candidate.drive_file_url} target="_blank" rel="noreferrer">
                                  <FileText className="mr-1.5 size-3.5 text-slate-500" />
                                  View CV
                                </a>
                              </Button>
                            )}

                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 border-slate-200 bg-white px-2.5 text-xs text-slate-700"
                              onClick={() => setSelectedCandidate(candidate)}
                            >
                              View Details
                              <ArrowRight className="ml-1 size-3" />
                            </Button>

                            <Button
                              size="sm"
                              variant={bucket === "Shortlisted" ? "default" : "outline"}
                              className={
                                bucket === "Shortlisted"
                                  ? "h-8 bg-emerald-600 px-2.5 text-xs text-white hover:bg-emerald-700"
                                  : "h-8 border-emerald-200 bg-emerald-50/50 px-2.5 text-xs text-emerald-700 hover:bg-emerald-100"
                              }
                              onClick={() => handleStatusChange(candidate.id, "Shortlisted")}
                            >
                              <Check className="mr-1 size-3" />
                              Shortlist
                            </Button>

                            <Button
                              size="sm"
                              variant={bucket === "Rejected" ? "destructive" : "outline"}
                              className={
                                bucket === "Rejected"
                                  ? "h-8 px-2.5 text-xs"
                                  : "h-8 border-red-200 bg-red-50/50 px-2.5 text-xs text-red-700 hover:bg-red-100"
                              }
                              onClick={() => handleStatusChange(candidate.id, "Rejected")}
                            >
                              <X className="mr-1 size-3" />
                              Reject
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="py-12 text-center text-slate-500">
                      {totalApplicants === 0 ? (
                        <div className="space-y-3">
                          <p className="text-sm font-medium text-slate-700">No candidate applications yet</p>
                          <p className="text-xs text-slate-500">
                            Share your TalentFlow Careers page so candidates can apply with their PDF CV.
                          </p>
                          <Button asChild size="sm" className="bg-[#0B2622] text-white hover:bg-[#123B35]">
                            <Link href="/" target="_blank">
                              Open Careers Page
                            </Link>
                          </Button>
                        </div>
                      ) : (
                        "No candidates match your current search or status filter."
                      )}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Candidate Details Side Drawer */}
      <Sheet open={Boolean(selectedCandidate)} onOpenChange={(open) => !open && setSelectedCandidate(null)}>
        <SheetContent className="w-full overflow-y-auto bg-white sm:max-w-xl">
          {selectedCandidate && (
            <div className="flex flex-col gap-5 p-1">
              <SheetHeader>
                <div className="flex items-start justify-between gap-3 pr-6">
                  <div className="flex items-center gap-3">
                    <Avatar className="size-12 rounded-full">
                      <AvatarFallback className={`font-semibold ${getAvatarTone(selectedCandidate.full_name)}`}>
                        {getInitials(selectedCandidate.full_name)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <SheetTitle className="text-xl text-slate-900">{selectedCandidate.full_name}</SheetTitle>
                      <SheetDescription className="text-xs text-slate-500">
                        {selectedCandidate.email} • Applied for {selectedCandidate.job_role}
                      </SheetDescription>
                    </div>
                  </div>

                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-center">
                    <div className="text-[10px] font-semibold uppercase text-emerald-700">AI Match</div>
                    <div className="font-bold text-lg tabular-nums text-emerald-800">
                      {selectedCandidate.ai_score !== null ? `${selectedCandidate.ai_score}%` : "N/A"}
                    </div>
                  </div>
                </div>
              </SheetHeader>

              {/* Candidate Meta & PDF CV Access */}
              <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-slate-500">
                    Submitted on{" "}
                    <span className="font-medium text-slate-800">
                      {new Date(selectedCandidate.created_at).toLocaleString()}
                    </span>
                  </div>
                  <Badge variant="outline" className={getStatusPillClass(getStatusBucket(selectedCandidate.status))}>
                    {getStatusBucket(selectedCandidate.status)}
                  </Badge>
                </div>

                {selectedCandidate.drive_file_url && (
                  <Button
                    asChild
                    size="sm"
                    className="w-full bg-[#0B2622] text-white hover:bg-[#123B35]"
                  >
                    <a href={selectedCandidate.drive_file_url} target="_blank" rel="noreferrer">
                      <FileText className="mr-2 size-4" />
                      Open Uploaded PDF CV (Google Drive)
                      <ExternalLink className="ml-2 size-3.5" />
                    </a>
                  </Button>
                )}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Button
                    size="sm"
                    variant={getStatusBucket(selectedCandidate.status) === "Shortlisted" ? "default" : "outline"}
                    className="border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    onClick={() => handleStatusChange(selectedCandidate.id, "Shortlisted")}
                  >
                    <Check className="mr-1.5 size-3.5" />
                    Shortlist
                  </Button>
                  <Button
                    size="sm"
                    variant={getStatusBucket(selectedCandidate.status) === "Rejected" ? "destructive" : "outline"}
                    className="border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                    onClick={() => handleStatusChange(selectedCandidate.id, "Rejected")}
                  >
                    <X className="mr-1.5 size-3.5" />
                    Reject
                  </Button>
                </div>
              </div>

              <Separator />

              {/* AI Evaluation Summary & Score */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-semibold text-slate-900">
                    <Sparkles className="size-4 text-blue-600" />
                    AI Evaluation Summary
                  </div>
                  {selectedCandidate.ai_verdict && (
                    <Badge variant="outline" className="text-xs">
                      {selectedCandidate.ai_verdict}
                    </Badge>
                  )}
                </div>

                {selectedCandidate.ai_score !== null && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs text-slate-600">
                      <span>Match against {FEATURED_OPENING.title}</span>
                      <span className="font-semibold tabular-nums text-slate-900">{selectedCandidate.ai_score}%</span>
                    </div>
                    <Progress
                      value={selectedCandidate.ai_score}
                      className={`h-2.5 bg-slate-100 ${getScoreBarClass(selectedCandidate.ai_score)}`}
                    />
                  </div>
                )}

                <p className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 text-sm leading-relaxed text-slate-700">
                  {selectedCandidate.ai_summary || "No AI summary recorded yet."}
                </p>

                {/* Extracted Skills */}
                <div className="space-y-2">
                  <Label className="text-xs uppercase tracking-wider text-slate-500">Extracted Skills</Label>
                  {selectedCandidate.ai_skills.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedCandidate.ai_skills.map((skill) => (
                        <Badge
                          key={skill}
                          variant="outline"
                          className="border-blue-200 bg-blue-50/60 text-blue-700 text-xs"
                        >
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">No skills extracted.</p>
                  )}
                </div>

                {selectedCandidate.ai_strengths.length > 0 && (
                  <div className="space-y-1.5">
                    <Label className="text-xs uppercase tracking-wider text-slate-500">Key Strengths</Label>
                    <ul className="space-y-1 text-sm text-slate-700">
                      {selectedCandidate.ai_strengths.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {selectedCandidate.ai_gaps.length > 0 && (
                  <div className="space-y-1.5">
                    <Label className="text-xs uppercase tracking-wider text-slate-500">Gaps & Verification</Label>
                    <ul className="space-y-1 text-sm text-slate-700">
                      {selectedCandidate.ai_gaps.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {selectedCandidate.ai_questions.length > 0 && (
                  <div className="space-y-1.5">
                    <Label className="text-xs uppercase tracking-wider text-slate-500">
                      Suggested Interview Questions
                    </Label>
                    <ol className="list-decimal space-y-1.5 pl-4 text-sm text-slate-700">
                      {selectedCandidate.ai_questions.map((q) => (
                        <li key={q}>{q}</li>
                      ))}
                    </ol>
                  </div>
                )}

                {/* Re-evaluate CV */}
                <div className="space-y-2 rounded-xl border border-slate-200/80 p-3">
                  <Label htmlFor="customCriteria" className="text-xs text-slate-600">
                    Re-run Gemini AI screening with optional custom criteria
                  </Label>
                  <Input
                    id="customCriteria"
                    placeholder="e.g. Prioritize SQL, Python, and dashboarding projects"
                    value={customCriteria}
                    onChange={(e) => setCustomCriteria(e.target.value)}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    disabled={reanalyzingId === selectedCandidate.id || !selectedCandidate.drive_file_id}
                    onClick={() => handleRerunGemini(selectedCandidate.id)}
                  >
                    <Sparkles className="mr-1.5 size-3.5 text-blue-600" />
                    {reanalyzingId === selectedCandidate.id ? "Re-evaluating PDF CV..." : "Re-run Gemini AI Check"}
                  </Button>
                </div>
              </div>

              <Separator />

              {/* Recruiter Notes */}
              <div className="space-y-3">
                <Label htmlFor="hrNotes" className="text-xs uppercase tracking-wider text-slate-500">
                  Recruiter Notes
                </Label>
                <Textarea
                  id="hrNotes"
                  rows={3}
                  placeholder="Add interview feedback or decision notes..."
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                />
                <Button
                  onClick={handleSaveNotes}
                  disabled={savingNotes}
                  className="w-full bg-[#0B2622] text-white hover:bg-[#123B35]"
                >
                  {savingNotes ? "Saving..." : "Save Notes"}
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
