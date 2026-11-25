import {
  RiAlarmWarningLine,
  RiCpuLine,
  RiDashboardLine,
  RiSettings3Line,
  RiStackLine,
} from "@remixicon/react";
import type { DashboardNavItem } from "@/components/application/dashboard/dashboard-sidebar";

export const APP_NAME = "IDP Fridge";

export const NAV_ITEMS: DashboardNavItem[] = [
  { key: "overview", label: "Overview", icon: RiDashboardLine, href: "/" },
  { key: "shelves", label: "Shelf Builder", icon: RiStackLine, href: "/shelves" },
  { key: "devices", label: "Devices", icon: RiCpuLine, href: "/devices" },
  { key: "alerts", label: "Alerts", icon: RiAlarmWarningLine, href: "/alerts" },
  { key: "settings", label: "Settings", icon: RiSettings3Line, href: "/settings" },
];

/** Maps a pathname to the nav key that should show as selected. */
export function navKeyForPath(pathname: string): string {
  if (pathname === "/" || pathname.startsWith("/boxes/")) return "overview";
  const match = NAV_ITEMS.find((item) => item.href && item.href !== "/" && pathname.startsWith(item.href));
  return match?.key ?? "overview";
}
