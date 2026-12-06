# TalentFlow — AI HR Screening Agent

Smarter Hiring. Brighter Futures.

## Table of Contents

- [Overview](#overview)
- [Demo](#demo)
- [Features](#features)
- [Technologies](#technologies)
- [Installation](#installation)
- [Usage](#usage)
- [Author](#author)
- [License](#license)

## Overview

TalentFlow combines modern full-stack recruitment workflows with AI-powered candidate screening. The platform provides a public Careers Portal where applicants can upload their PDF CV (with automatic AI form autofill) and a protected Recruiter Admin Dashboard that archives CVs in Google Drive, stores structured candidate profiles in Supabase, and ranks applicants against the Job Description using Google Gemini AI.

## Demo

Check out the live demo: [TalentFlow Live Demo](https://talentflow-hr-ai-agent.vercel.app)

## Features

- **AI CV Auto-Fill:** Uploading a PDF CV automatically extracts the candidate's name, email, phone number, qualification, field of study, and experience level using Google Gemini AI.
- **Automated JD Screening:** Evaluates every uploaded PDF CV against the **Graduate Trainee – Business Analytics** job description, generating a 0–100 match score, summary, extracted skills, strengths, gaps, and tailored interview questions.
- **Google Drive CV Storage:** Automatically archives uploaded PDF resumes in a dedicated Google Drive folder for instant recruiter access.
- **Live Supabase Analytics Dashboard:** Dynamically computes Total Applicants, Top Matches, Shortlisted, and Pending Review KPIs along with Applicant Activity and Candidate Status charts.
- **Ranked Candidates Pipeline:** Sorts applicants in descending order of AI match score with search, status/job filters, direct CV preview, detailed AI evaluation drawer, and one-click Shortlist / Reject actions.
- **Privacy & Authentication:** Protects all admin routes and APIs behind recruiter authentication while keeping AI scores, rankings, and internal notes hidden from candidates.

## Technologies

- **Next.js 16 (App Router):** Server-side rendering, App Router pages, and secure API route handlers.
- **TypeScript:** Strongly typed codebase across frontend components and backend integrations.
- **Tailwind CSS & Shadcn UI:** Clean, responsive UI components and modern SaaS dashboard layout.
- **Recharts:** Interactive Applicant Activity line/area chart and Candidate Status doughnut visualization.
- **Google Gemini API:** Multimodal PDF CV parsing, skill extraction, and job description scoring.
- **Google Drive API:** OAuth 2.0 integration for automated PDF CV archiving and retrieval.
- **Supabase:** PostgreSQL database for storing candidate profiles, pipeline statuses, and AI screening reports.

## Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/aleena-ather/talentflow-hr-ai-agent.git
   cd talentflow-hr-ai-agent
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up the Supabase database**
   Run [`supabase/schema.sql`](./supabase/schema.sql) in your Supabase SQL Editor to create the `public.candidates` table.

4. **Configure environment variables**
   Create a `.env.local` file in the project root using `.env.example` as a template and add your Supabase, Google Drive, Gemini API, and Admin login credentials.

5. **Run the development server**
   ```bash
   npm run dev
   ```

## Usage

- **Candidate Portal (`/` or `/apply`):** Candidates view the open role, upload a PDF CV to auto-fill their details, review the form, and submit their application.
- **Recruiter Admin Portal (`/login` → `/admin`):** Authorized recruiters sign in to monitor recruitment metrics, filter ranked candidates, open Google Drive CVs, inspect Gemini AI evaluation reports, and shortlist or reject applicants.

## Author

- **Aleena Ather** — [@aleena-ather](https://github.com/aleena-ather)

## License

This project is licensed under the MIT License — see the [LICENSE](./LICENSE) file for details.
