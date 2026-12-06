import type { Metadata } from "next";

import { CareersPortal } from "@/components/careers/careers-portal";

export const metadata: Metadata = {
  title: "TalentFlow Careers | Apply Now",
  description: "Apply for Graduate Trainee – Business Analytics and upload your PDF CV at TalentFlow.",
  alternates: {
    canonical: "/apply",
  },
};

export default function ApplyPage() {
  return <CareersPortal />;
}
