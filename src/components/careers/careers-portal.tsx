"use client";

import * as React from "react";

import Link from "next/link";

import {
  ArrowDown,
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  Loader2,
  MapPin,
  ShieldCheck,
  Sparkles,
  Sprout,
  UploadCloud,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { EXPERIENCE_OPTIONS, FEATURED_OPENING, QUALIFICATION_OPTIONS } from "@/lib/jobs";

interface SubmissionConfirmation {
  id: string;
  full_name: string;
  job_role: string;
}

export function CareersPortal() {
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [qualification, setQualification] = React.useState<string>("");
  const [fieldOfStudy, setFieldOfStudy] = React.useState("");
  const [experienceLabel, setExperienceLabel] = React.useState<string>("");
  const [cvFile, setCvFile] = React.useState<File | null>(null);

  const [parsingCv, setParsingCv] = React.useState(false);
  const [autofillNote, setAutofillNote] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [confirmation, setConfirmation] = React.useState<SubmissionConfirmation | null>(null);

  const formSectionRef = React.useRef<HTMLDivElement>(null);
  const fullNameInputRef = React.useRef<HTMLInputElement>(null);

  const scrollToForm = () => {
    formSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => {
      fullNameInputRef.current?.focus();
    }, 350);
  };

  const handleCvSelected = async (selectedFile: File | null) => {
    setError(null);
    setAutofillNote(null);

    if (!selectedFile) {
      setCvFile(null);
      return;
    }

    if (!selectedFile.name.toLowerCase().endsWith(".pdf") && selectedFile.type !== "application/pdf") {
      setCvFile(null);
      setError("Only PDF (.pdf) CV files are accepted.");
      return;
    }

    setCvFile(selectedFile);
    setParsingCv(true);

    try {
      const formData = new FormData();
      formData.append("cv", selectedFile);

      const response = await fetch("/api/apply/parse-cv", {
        method: "POST",
        body: formData,
      });

      const data = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        profile?: {
          fullName?: string;
          email?: string;
          phone?: string;
          qualification?: string;
          fieldOfStudy?: string;
          experienceLabel?: string;
        };
      };

      if (response.ok && data.success && data.profile) {
        const p = data.profile;
        if (p.fullName) setFullName(p.fullName);
        if (p.email) setEmail(p.email);
        if (p.phone) setPhone(p.phone);
        if (p.qualification) setQualification(p.qualification);
        if (p.fieldOfStudy) setFieldOfStudy(p.fieldOfStudy);
        if (p.experienceLabel) setExperienceLabel(p.experienceLabel);
        setAutofillNote("Details auto-filled from your CV. Please review before submitting.");
      } else {
        setAutofillNote("CV attached. Please complete any remaining fields below.");
      }
    } catch {
      setAutofillNote("CV attached. Please complete the fields below.");
    } finally {
      setParsingCv(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!cvFile) {
      setError("Please upload your CV in PDF format.");
      return;
    }

    if (!cvFile.name.toLowerCase().endsWith(".pdf") && cvFile.type !== "application/pdf") {
      setError("Only PDF (.pdf) CV files are accepted.");
      return;
    }

    if (!fullName.trim() || !email.trim()) {
      setError("Please enter your full name and email address.");
      return;
    }

    if (!qualification) {
      setError("Please select your highest qualification.");
      return;
    }

    if (!fieldOfStudy.trim()) {
      setError("Please enter your field of study.");
      return;
    }

    if (!experienceLabel) {
      setError("Please select your years of experience.");
      return;
    }

    const expOption = EXPERIENCE_OPTIONS.find((opt) => opt.label === experienceLabel);

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("fullName", fullName.trim());
      formData.append("email", email.trim());
      formData.append("phone", phone.trim());
      formData.append("qualification", qualification);
      formData.append("fieldOfStudy", fieldOfStudy.trim());
      formData.append("experienceLabel", experienceLabel);
      formData.append("experienceYears", String(expOption?.years ?? 0));
      formData.append("jobRole", FEATURED_OPENING.title);
      formData.append("cv", cvFile);

      const response = await fetch("/api/apply", {
        method: "POST",
        body: formData,
      });

      const data = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
        candidate?: SubmissionConfirmation;
      };

      if (!response.ok || !data.success || !data.candidate) {
        setError(data.message || "Unable to submit your application. Please try again.");
        return;
      }

      setConfirmation(data.candidate);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError("Network error while submitting your application. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setConfirmation(null);
    setFullName("");
    setEmail("");
    setPhone("");
    setQualification("");
    setFieldOfStudy("");
    setExperienceLabel("");
    setCvFile(null);
    setAutofillNote(null);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#F7FAF9] text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-xl bg-[#0C2B27] text-emerald-300 shadow-xs">
              <Sprout className="size-4" />
            </div>
            <div>
              <div className="font-semibold text-base tracking-tight text-slate-900">TalentFlow</div>
              <div className="text-[11px] text-slate-500">Smarter Hiring. Brighter Futures.</div>
            </div>
          </Link>

          <Button asChild variant="ghost" size="sm" className="text-slate-600 hover:text-slate-900">
            <Link href="/login">Recruiter Login</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6 md:py-9">
        {confirmation ? (
          <Card className="mx-auto my-6 max-w-xl border-slate-200/90 bg-white shadow-sm">
            <CardHeader className="space-y-3 pt-8 text-center">
              <div className="mx-auto grid size-14 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="size-7" />
              </div>
              <CardTitle className="text-2xl text-slate-900">Application Submitted Successfully!</CardTitle>
              <CardDescription className="text-sm leading-relaxed text-slate-600">
                Thank you for applying to TalentFlow. Your application has been received and will be reviewed by our
                recruitment team.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-6 pb-8">
              <div className="grid gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-sm sm:grid-cols-2">
                <div>
                  <div className="text-xs text-slate-500">Applicant</div>
                  <div className="mt-0.5 font-medium text-slate-900">{confirmation.full_name}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Position</div>
                  <div className="mt-0.5 font-medium text-slate-900">{confirmation.job_role}</div>
                </div>
                <div className="sm:col-span-2">
                  <div className="text-xs text-slate-500">Application Reference</div>
                  <div className="mt-0.5 truncate font-mono text-xs text-slate-700">{confirmation.id}</div>
                </div>
              </div>

              <div className="flex justify-center">
                <Button onClick={handleReset} className="bg-[#0C2B27] text-white hover:bg-[#133E38]">
                  Submit Another Application
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-7">
            {/* Compact Hero Section */}
            <section className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white px-6 py-6 shadow-xs sm:px-8 sm:py-7">
              <div className="pointer-events-none absolute -top-20 -right-20 size-56 rounded-full bg-blue-500/5 blur-3xl" />
              <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="max-w-2xl space-y-2">
                  <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/70 px-3 py-0.5 font-medium text-blue-700 text-xs">
                    <span className="size-1.5 rounded-full bg-blue-600" />
                    Early Careers Opening
                  </div>

                  <h1 className="font-semibold text-2xl tracking-tight text-slate-900 sm:text-3xl">
                    Find the Right Opportunity. Start Your Journey.
                  </h1>

                  <p className="text-sm leading-relaxed text-slate-600">
                    Launch your career with TalentFlow. Review the open role below and upload your PDF CV to apply in
                    seconds.
                  </p>
                </div>

                <div className="flex shrink-0 flex-col items-start gap-2 md:items-end">
                  <Button
                    size="lg"
                    onClick={scrollToForm}
                    className="bg-[#0C2B27] text-white shadow-xs hover:bg-[#133E38]"
                  >
                    Apply Now
                    <ArrowDown className="ml-2 size-4" />
                  </Button>
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <ShieldCheck className="size-3.5 text-[#0C2B27]" />
                    Upload PDF CV to auto-fill form
                  </span>
                </div>
              </div>
            </section>

            {/* Two-Column Layout: Left Job Description + Right Application Form */}
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
              {/* Left Side: Job Opening & Complete Job Description */}
              <Card className="border-slate-200/80 bg-white shadow-xs lg:col-span-6">
                <CardHeader className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge className="bg-[#0C2B27]/10 text-[#0C2B27] hover:bg-[#0C2B27]/15">
                      {FEATURED_OPENING.department}
                    </Badge>
                    <Badge variant="outline" className="border-blue-200 bg-blue-50/60 text-blue-700">
                      {FEATURED_OPENING.employmentType}
                    </Badge>
                  </div>

                  <CardTitle className="text-2xl text-slate-900">{FEATURED_OPENING.title}</CardTitle>

                  <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs text-slate-600 sm:grid-cols-2">
                    <div className="flex items-center gap-2">
                      <Building2 className="size-3.5 shrink-0 text-[#0C2B27]" />
                      <span>
                        <strong className="text-slate-800">Department:</strong> {FEATURED_OPENING.department}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Briefcase className="size-3.5 shrink-0 text-[#0C2B27]" />
                      <span>
                        <strong className="text-slate-800">Type:</strong> {FEATURED_OPENING.employmentType}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="size-3.5 shrink-0 text-blue-600" />
                      <span>
                        <strong className="text-slate-800">Experience:</strong> {FEATURED_OPENING.experienceLevel}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="size-3.5 shrink-0 text-blue-600" />
                      <span>
                        <strong className="text-slate-800">Location:</strong> {FEATURED_OPENING.location}
                      </span>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-5 text-sm">
                  <div className="space-y-1.5">
                    <h3 className="font-semibold text-xs uppercase tracking-wider text-slate-500">About the Role</h3>
                    <p className="leading-relaxed text-slate-600">{FEATURED_OPENING.summary}</p>
                  </div>

                  <Separator className="bg-slate-200/70" />

                  <div className="space-y-2">
                    <h3 className="font-semibold text-xs uppercase tracking-wider text-slate-500">
                      Key Responsibilities
                    </h3>
                    <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-600">
                      {FEATURED_OPENING.responsibilities.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <Separator className="bg-slate-200/70" />

                  <div className="space-y-2">
                    <h3 className="flex items-center gap-1.5 font-semibold text-xs uppercase tracking-wider text-slate-500">
                      <GraduationCap className="size-3.5 text-[#0C2B27]" />
                      Required Qualifications
                    </h3>
                    <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-600">
                      {FEATURED_OPENING.qualifications.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <Separator className="bg-slate-200/70" />

                  <div className="space-y-2.5">
                    <h3 className="font-semibold text-xs uppercase tracking-wider text-slate-500">Required Skills</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {FEATURED_OPENING.recommendedSkills.map((skill) => (
                        <Badge
                          key={skill}
                          variant="outline"
                          className="border-slate-200 bg-slate-50 text-slate-700 text-xs font-medium"
                        >
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <Separator className="bg-slate-200/70" />

                  <div className="space-y-2">
                    <h3 className="font-semibold text-xs uppercase tracking-wider text-slate-500">
                      Experience Requirements
                    </h3>
                    <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-600">
                      {FEATURED_OPENING.experienceRequirements.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </CardContent>
              </Card>

              {/* Right Side: Application Form */}
              <div ref={formSectionRef} className="scroll-mt-20 lg:col-span-6">
                <Card className="border-slate-200/80 bg-white shadow-xs">
                  <CardHeader>
                    <CardTitle className="text-xl text-slate-900">Application Form</CardTitle>
                    <CardDescription className="text-slate-500">
                      Applying for{" "}
                      <span className="font-medium text-slate-800">{FEATURED_OPENING.title}</span>
                    </CardDescription>
                  </CardHeader>

                  <CardContent>
                    <form onSubmit={handleSubmit} className="space-y-4">
                      {error && (
                        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-700 text-sm">
                          {error}
                        </div>
                      )}

                      {/* CV Upload First — Auto-fills fields below */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <Label htmlFor="cvUpload" className="text-slate-700">
                            Upload CV (PDF only) *
                          </Label>
                          <span className="inline-flex items-center gap-1 font-medium text-[11px] text-blue-600">
                            <Sparkles className="size-3" />
                            Auto-fills form details
                          </span>
                        </div>
                        <label
                          htmlFor="cvUpload"
                          className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-4 py-5 text-center transition hover:border-[#0C2B27]/50 hover:bg-slate-50"
                        >
                          {parsingCv ? (
                            <>
                              <div className="grid size-10 place-items-center rounded-full bg-blue-50 text-blue-600">
                                <Loader2 className="size-5 animate-spin" />
                              </div>
                              <div className="font-medium text-sm text-slate-900">
                                Extracting details from your CV...
                              </div>
                              <div className="text-xs text-slate-500">{cvFile?.name}</div>
                            </>
                          ) : cvFile ? (
                            <>
                              <div className="grid size-10 place-items-center rounded-full bg-blue-50 text-blue-600">
                                <FileText className="size-5" />
                              </div>
                              <div className="font-medium text-sm text-slate-900">{cvFile.name}</div>
                              <div className="text-xs text-slate-500">
                                {(cvFile.size / 1024).toFixed(1)} KB • Click to replace PDF
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="grid size-10 place-items-center rounded-full bg-[#0C2B27]/10 text-[#0C2B27]">
                                <UploadCloud className="size-5" />
                              </div>
                              <div className="font-medium text-sm text-slate-900">
                                Upload your PDF CV to auto-fill details
                              </div>
                              <div className="text-xs text-slate-500">PDF format only • Max 10 MB</div>
                            </>
                          )}
                          <input
                            id="cvUpload"
                            type="file"
                            accept=".pdf,application/pdf"
                            className="sr-only"
                            onChange={(e) => void handleCvSelected(e.target.files?.[0] ?? null)}
                          />
                        </label>
                        {autofillNote && !parsingCv && (
                          <p className="flex items-center gap-1.5 text-emerald-700 text-xs">
                            <CheckCircle2 className="size-3.5 shrink-0" />
                            <span>{autofillNote}</span>
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="fullName" className="text-slate-700">
                          Full Name *
                        </Label>
                        <Input
                          ref={fullNameInputRef}
                          id="fullName"
                          required
                          placeholder="e.g. Ayesha Khan"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="border-slate-200 bg-slate-50/50 focus-visible:border-[#0C2B27]"
                        />
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="email" className="text-slate-700">
                            Email Address *
                          </Label>
                          <Input
                            id="email"
                            type="email"
                            required
                            placeholder="ayesha.khan@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="border-slate-200 bg-slate-50/50 focus-visible:border-[#0C2B27]"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="phone" className="text-slate-700">
                            Phone Number <span className="font-normal text-slate-400">(Optional)</span>
                          </Label>
                          <Input
                            id="phone"
                            type="tel"
                            placeholder="+92 300 1234567"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            className="border-slate-200 bg-slate-50/50 focus-visible:border-[#0C2B27]"
                          />
                        </div>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="qualification" className="text-slate-700">
                            Highest Qualification *
                          </Label>
                          <Select value={qualification} onValueChange={setQualification}>
                            <SelectTrigger
                              id="qualification"
                              className="w-full border-slate-200 bg-slate-50/50 focus:border-[#0C2B27]"
                            >
                              <SelectValue placeholder="Select qualification" />
                            </SelectTrigger>
                            <SelectContent>
                              {QUALIFICATION_OPTIONS.map((option) => (
                                <SelectItem key={option} value={option}>
                                  {option}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="fieldOfStudy" className="text-slate-700">
                            Field of Study *
                          </Label>
                          <Input
                            id="fieldOfStudy"
                            required
                            placeholder="e.g. Business Analytics, CS"
                            value={fieldOfStudy}
                            onChange={(e) => setFieldOfStudy(e.target.value)}
                            className="border-slate-200 bg-slate-50/50 focus-visible:border-[#0C2B27]"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="experienceLabel" className="text-slate-700">
                          Years of Experience *
                        </Label>
                        <Select value={experienceLabel} onValueChange={setExperienceLabel}>
                          <SelectTrigger
                            id="experienceLabel"
                            className="w-full border-slate-200 bg-slate-50/50 focus:border-[#0C2B27]"
                          >
                            <SelectValue placeholder="Select experience level" />
                          </SelectTrigger>
                          <SelectContent>
                            {EXPERIENCE_OPTIONS.map((opt) => (
                              <SelectItem key={opt.label} value={opt.label}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <Button
                        type="submit"
                        size="lg"
                        disabled={submitting || parsingCv}
                        className="mt-2 w-full bg-[#0C2B27] text-white shadow-xs hover:bg-[#133E38] disabled:cursor-not-allowed disabled:border disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500 disabled:opacity-100"
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="mr-2 size-4 animate-spin" />
                            Uploading CV &amp; Submitting...
                          </>
                        ) : (
                          <>
                            Submit Application
                            <ArrowRight className="ml-2 size-4" />
                          </>
                        )}
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
