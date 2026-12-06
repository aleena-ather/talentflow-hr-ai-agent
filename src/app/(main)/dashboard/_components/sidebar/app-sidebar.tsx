"use client";

import * as React from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { LogOut, Sprout } from "lucide-react";
import { useShallow } from "zustand/react/shallow";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { APP_CONFIG } from "@/config/app-config";
import { sidebarItems } from "@/navigation/sidebar/sidebar-items";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

import { NavMain } from "./nav-main";

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const router = useRouter();
  const { sidebarVariant, sidebarCollapsible, isSynced } = usePreferencesStore(
    useShallow((s) => ({
      sidebarVariant: s.values.sidebar_variant,
      sidebarCollapsible: s.values.sidebar_collapsible,
      isSynced: s.isSynced,
    })),
  );

  const variant = isSynced ? sidebarVariant : props.variant;
  const collapsible = isSynced ? sidebarCollapsible : props.collapsible;

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  return (
    <Sidebar
      {...props}
      variant={variant}
      collapsible={collapsible}
      style={
        {
          "--sidebar": "#0B2622",
          "--sidebar-foreground": "#E6F2EF",
          "--sidebar-accent": "rgba(255, 255, 255, 0.10)",
          "--sidebar-accent-foreground": "#FFFFFF",
          "--sidebar-border": "rgba(255, 255, 255, 0.10)",
          "--sidebar-primary": "#10B981",
          "--sidebar-primary-foreground": "#FFFFFF",
        } as React.CSSProperties
      }
      className="border-r-0 bg-[#0B2622] text-[#E6F2EF]"
    >
      <SidebarHeader className="px-3 pt-4 pb-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="lg" className="hover:bg-white/5">
              <Link prefetch={false} href="/admin" className="flex items-center gap-3">
                <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/20">
                  <Sprout className="size-4.5" />
                </div>
                <div className="grid text-left leading-tight group-data-[collapsible=icon]:hidden">
                  <span className="font-semibold text-base text-white tracking-tight">{APP_CONFIG.name}</span>
                  <span className="text-[11px] text-emerald-200/70">{APP_CONFIG.tagline}</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="px-2">
        <React.Suspense fallback={null}>
          <NavMain items={sidebarItems} />
        </React.Suspense>
      </SidebarContent>

      <SidebarFooter className="space-y-4 px-3 pb-5">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={handleLogout}
              tooltip="Logout"
              className="text-emerald-100/80 hover:bg-white/10 hover:text-white"
            >
              <LogOut className="size-4" />
              <span>Logout</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>

        <div className="rounded-xl bg-white/[0.04] p-3.5 text-emerald-100/75 text-xs leading-relaxed group-data-[collapsible=icon]:hidden">
          Better talent drives a brighter future.
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
