import {
  LayoutDashboard,
  FolderKanban,
  Github,
  Rocket,
  AlertTriangle,
  BarChart3,
  Sparkles,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

/** Primary sidebar navigation, matching the product spec's sidebar. */
export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Projects", href: "/dashboard/projects", icon: FolderKanban },
  { label: "GitHub", href: "/dashboard/github", icon: Github },
  { label: "Deployments", href: "/dashboard/deployments", icon: Rocket },
  { label: "Incidents", href: "/dashboard/incidents", icon: AlertTriangle },
  { label: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
  { label: "AI Assistant", href: "/dashboard/assistant", icon: Sparkles },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
];
