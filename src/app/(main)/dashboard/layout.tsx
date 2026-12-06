import type { ReactNode } from "react";

import { AdminShell } from "@/app/(main)/_components/admin-shell";

export default function DashboardLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <AdminShell>{children}</AdminShell>;
}
