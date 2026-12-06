"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { Separator } from "@/components/ui/separator";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import type { NavGroup, NavMainLinkItem } from "@/navigation/sidebar/sidebar-items";

interface NavMainProps {
  readonly items: readonly NavGroup[];
}

export function NavMain({ items }: NavMainProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeView = searchParams.get("view") ?? "overview";

  const isItemActive = (url: string) => {
    if (url === "/admin") {
      return pathname === "/admin" && activeView === "overview";
    }
    const queryPart = url.split("?view=")[1];
    if (queryPart) {
      return pathname === "/admin" && activeView === queryPart;
    }
    return pathname === url;
  };

  return (
    <>
      {items.map((group, groupIndex) => (
        <div key={group.id}>
          {groupIndex > 0 && <Separator className="my-2 bg-white/10" />}
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {group.items.map((item) => {
                  const linkItem = item as NavMainLinkItem;
                  const Icon = linkItem.icon;
                  const active = isItemActive(linkItem.url);
                  return (
                    <SidebarMenuItem key={linkItem.id}>
                      <SidebarMenuButton
                        asChild
                        tooltip={linkItem.title}
                        isActive={active}
                        className={
                          active
                            ? "rounded-lg bg-white/12 font-medium text-white hover:bg-white/15 hover:text-white"
                            : "rounded-lg text-emerald-100/75 hover:bg-white/8 hover:text-white"
                        }
                      >
                        <Link prefetch={false} href={linkItem.url}>
                          {Icon && <Icon className="size-4" />}
                          <span>{linkItem.title}</span>
                        </Link>
                      </SidebarMenuButton>
                      {linkItem.badge && <SidebarMenuBadge>{linkItem.badge}</SidebarMenuBadge>}
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </div>
      ))}
    </>
  );
}
