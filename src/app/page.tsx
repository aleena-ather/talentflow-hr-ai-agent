import type { Metadata } from "next";

import { CareersPortal } from "@/components/careers/careers-portal";

export const metadata: Metadata = {
  title: "TalentFlow Careers | Graduate Trainee – Business Analytics",
  description:
    "Find the right opportunity and start your journey. Apply for Graduate Trainee – Business Analytics at TalentFlow.",
  alternates: {
    canonical: "/",
  },
};

export default function HomePage() {
  return <CareersPortal />;
}
