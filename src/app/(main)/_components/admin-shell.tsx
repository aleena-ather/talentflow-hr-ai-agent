import type { ReactNode } from "react";

import { cookies } from "next/headers";
import Link from "next/link";

import { cn } from "cn";
import { ExternalLink } from "lucide-react";

import { AccountSwitcher } from "@/app/(main)/dashboard/_components/header/account-switcher";
import { AppSidebar } from "@/app/(main)/dashboard/_components/sidebar/app-sidebar";
import { Button } from "@/components/ui/button";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { users } from "@/data/users";
import { getPreference } from "@/server/server-actions";

export async function AdminShell({ children }: Readonly<{ children: ReactNode }>) {
  const cookieStore = await cookies();
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";
  const [variant, collapsible] = await Promise.all([
    getPreference("sidebar_variant"),
    getPreference("sidebar_collapsible"),
  ]);

  return (
    <SidebarProvider
      defaultOpen={defaultOpen}
      style={
        {
          "--sidebar-width": "15.5rem",
        } as React.CSSProperties
      }
    >
      <AppSidebar variant={variant} collapsible={collapsible} />
      <SidebarInset
        className={cn(
          "bg-[#F6F9F8] text-slate-900",
          "min-w-0 overflow-x-clip",
        )}
      >
        <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md lg:px-6">
          <div className="flex w-full items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <SidebarTrigger className="-ml-1 text-slate-600 hover:text-slate-900" />
              <span className="hidden text-xs font-medium text-slate-400 sm:inline">
                TalentFlow Recruitment Suite
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Button asChild variant="outline" size="sm" className="h-8 border-slate-200 bg-white text-xs text-slate-700">
                <Link href="/" target="_blank" rel="noreferrer">
                  Careers Page
                  <ExternalLink className="ml-1.5 size-3" />
                </Link>
              </Button>
              <AccountSwitcher users={users} />
            </div>
          </div>
        </header>
        <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden p-4 md:p-6">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
