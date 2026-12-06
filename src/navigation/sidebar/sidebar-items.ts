import { CheckCircle2, Home, type LucideIcon, Settings, Users, XCircle } from "lucide-react";

export type NavBadge = "new" | "soon";

export interface NavSubItem {
  id: string;
  title: string;
  url: string;
  icon?: LucideIcon;
  badge?: NavBadge;
  disabled?: boolean;
  newTab?: boolean;
}

interface NavItemBase {
  id: string;
  title: string;
  icon?: LucideIcon;
  badge?: NavBadge;
  disabled?: boolean;
  newTab?: boolean;
}

export interface NavMainLinkItem extends NavItemBase {
  url: string;
  subItems?: never;
}

export interface NavMainParentItem extends NavItemBase {
  subItems: NavSubItem[];
}

export type NavMainItem = NavMainLinkItem | NavMainParentItem;

export interface NavGroup {
  id: number;
  label?: string;
  items: NavMainItem[];
}

export const sidebarItems: NavGroup[] = [
  {
    id: 1,
    items: [
      {
        id: "overview",
        title: "Overview",
        url: "/admin",
        icon: Home,
      },
      {
        id: "candidates",
        title: "Candidates",
        url: "/admin?view=candidates",
        icon: Users,
      },
      {
        id: "shortlisted",
        title: "Shortlisted",
        url: "/admin?view=shortlisted",
        icon: CheckCircle2,
      },
      {
        id: "rejected",
        title: "Rejected",
        url: "/admin?view=rejected",
        icon: XCircle,
      },
    ],
  },
  {
    id: 2,
    items: [
      {
        id: "settings",
        title: "Settings",
        url: "/admin?view=settings",
        icon: Settings,
      },
    ],
  },
];
