export interface JobOpening {
  id: string;
  title: string;
  department: string;
  employmentType: string;
  experienceLevel: string;
  location: string;
  summary: string;
  responsibilities: string[];
  qualifications: string[];
  recommendedSkills: string[];
  experienceRequirements: string[];
  educationRequirement: string;
}

export const QUALIFICATION_OPTIONS = [
  "Bachelor's Degree",
  "Master's Degree",
  "Currently Enrolled (Final Year Bachelor's)",
  "Associate Degree / Diploma",
  "PhD / Doctorate",
] as const;

export const EXPERIENCE_OPTIONS = [
  { label: "Fresh Graduate", years: 0 },
  { label: "Less than 1 year", years: 0.5 },
  { label: "1–2 years", years: 1.5 },
  { label: "3–5 years", years: 4 },
  { label: "More than 5 years", years: 6 },
] as const;

export const FEATURED_OPENING: JobOpening = {
  id: "graduate-trainee-business-analytics",
  title: "Graduate Trainee – Business Analytics",
  department: "Business & Operations",
  employmentType: "Full-time",
  experienceLevel: "Fresh Graduate – 1 year",
  location: "Hybrid / On-site",
  educationRequirement:
    "Bachelor's degree in Business Analytics, Computer Science, Data Science, Economics, Statistics, or a related field",
  summary:
    "As a Graduate Trainee in Business Analytics, you will partner with our Business & Operations teams to transform operational and customer datasets into clear KPI reports, executive dashboards, and actionable insights that support strategic decision-making.",
  responsibilities: [
    "Collect, clean, and analyze structured operational, sales, and performance datasets to identify trends and bottlenecks",
    "Design and maintain recurring KPI trackers, analytical summaries, and interactive dashboards for business stakeholders",
    "Assist senior analysts with ad-hoc forecasting, cohort analysis, and process improvement initiatives",
    "Document data definitions and coordinate with engineering and operations teams to improve reporting accuracy",
  ],
  qualifications: [
    "Bachelor's degree in Business Analytics, Data Science, Computer Science, Statistics, Economics, or a related quantitative discipline",
    "Strong analytical reasoning, structured problem-solving mindset, and high attention to detail",
    "Clear written and verbal communication skills with the ability to present findings to non-technical stakeholders",
  ],
  recommendedSkills: [
    "SQL",
    "Microsoft Excel",
    "Python",
    "Power BI",
    "Tableau",
    "Data Analysis",
    "Business Reporting",
    "Statistics",
  ],
  experienceRequirements: [
    "Fresh Graduate to 1 year of relevant experience (academic capstone projects, data analytics coursework, or internships welcome)",
    "Hands-on exposure to querying databases with SQL and building charts/dashboards in Excel, Power BI, or Tableau",
  ],
};

export const JOB_OPENINGS: JobOpening[] = [FEATURED_OPENING];

export function findJobByTitle(title: string): JobOpening | undefined {
  const normalized = title.trim().toLowerCase();
  return JOB_OPENINGS.find((job) => job.title.toLowerCase() === normalized);
}

export function formatJobDescriptionForAi(job: JobOpening): string {
  return [
    `Job Title: ${job.title}`,
    `Department: ${job.department}`,
    `Employment Type: ${job.employmentType}`,
    `Experience Level: ${job.experienceLevel}`,
    `About the Role:\n${job.summary}`,
    `Key Responsibilities:\n- ${job.responsibilities.join("\n- ")}`,
    `Required Qualifications:\n- ${job.qualifications.join("\n- ")}`,
    `Required Skills: ${job.recommendedSkills.join(", ")}`,
    `Experience Requirements:\n- ${job.experienceRequirements.join("\n- ")}`,
  ].join("\n\n");
}
