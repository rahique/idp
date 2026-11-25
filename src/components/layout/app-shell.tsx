"use client";

import { Suspense, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { DashboardSidebar } from "@/components/application/dashboard/dashboard-sidebar";
import { NAV_ITEMS, navKeyForPath } from "@/config/navigation";
import { AccountHeader } from "@/features/auth/account-header";
import { DataSourceBanner } from "./data-source-banner";

/** Reads the URL, so it must render inside <Suspense> for dynamic routes to prerender. */
function NavSidebar({ selected }: { selected?: string }) {
  return <DashboardSidebar items={NAV_ITEMS} selected={selected ?? ""} showTemplateExtras={false} header={<AccountHeader />} />;
}

function RoutedNavSidebar() {
  return <NavSidebar selected={navKeyForPath(usePathname())} />;
}

/** Sidebar + content frame shared by every dashboard page. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen gap-4 bg-background-full p-3">
      <div className="sticky top-3 hidden h-[calc(100vh-24px)] lg:block">
        <Suspense fallback={<NavSidebar />}>
          <RoutedNavSidebar />
        </Suspense>
      </div>
      <main className="flex min-w-0 flex-1 flex-col gap-6 px-1 py-3 lg:px-4">
        <DataSourceBanner />
        {children}
      </main>
    </div>
  );
}
