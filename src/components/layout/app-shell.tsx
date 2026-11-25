"use client";

import { Suspense, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { RiMenuLine } from "@remixicon/react";
import { DashboardSidebar } from "@/components/application/dashboard/dashboard-sidebar";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Drawer } from "@/components/base/drawer/drawer";
import { APP_NAME, NAV_ITEMS, navKeyForPath } from "@/config/navigation";
import { AccountHeader } from "@/features/auth/account-header";
import { DataSourceBanner } from "./data-source-banner";

/** Reads the URL, so it must render inside <Suspense> for dynamic routes to prerender. */
function NavSidebar({ selected, mobile, onClose }: { selected?: string; mobile?: boolean; onClose?: () => void }) {
  return (
    <DashboardSidebar
      items={NAV_ITEMS}
      selected={selected ?? ""}
      showTemplateExtras={false}
      header={<AccountHeader />}
      mobile={mobile}
      onClose={onClose}
      className={mobile ? "h-full w-full" : undefined}
    />
  );
}

function RoutedNavSidebar(props: { mobile?: boolean; onClose?: () => void }) {
  return <NavSidebar selected={navKeyForPath(usePathname())} {...props} />;
}

/**
 * Sidebar + content frame shared by every dashboard page. From `lg` up the
 * sidebar is always visible; below that a top bar opens it in a drawer.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen gap-4 bg-background-full p-3">
      <div className="sticky top-3 hidden h-[calc(100vh-24px)] lg:block">
        <Suspense fallback={<NavSidebar />}>
          <RoutedNavSidebar />
        </Suspense>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 pb-2 lg:hidden">
          <IconButton icon={RiMenuLine} aria-label="Open menu" onClick={() => setMenuOpen(true)} />
          <span className="text-headline-medium text-text-primary">{APP_NAME}</span>
        </header>
        <main className="flex min-w-0 flex-1 flex-col gap-6 px-1 py-3 lg:px-4">
          <DataSourceBanner />
          {children}
        </main>
      </div>

      <Drawer isOpen={menuOpen} onOpenChange={setMenuOpen} placement="start" size="sm" aria-label="Menu" className="p-0">
        <Suspense fallback={<NavSidebar mobile onClose={() => setMenuOpen(false)} />}>
          <RoutedNavSidebar mobile onClose={() => setMenuOpen(false)} />
        </Suspense>
      </Drawer>
    </div>
  );
}
