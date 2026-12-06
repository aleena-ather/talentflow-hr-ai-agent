import packageJson from "../../package.json";

const currentYear = new Date().getFullYear();

export const APP_CONFIG = {
  name: "TalentFlow",
  tagline: "Smarter Hiring. Brighter Futures.",
  version: packageJson.version,
  copyright: `© ${currentYear}, TalentFlow.`,
  meta: {
    title: "TalentFlow | Smarter Hiring & AI Candidate Screening",
    description:
      "Modern recruitment platform with Google Drive CV storage, Supabase candidate tracking, and Gemini AI screening.",
  },
};
