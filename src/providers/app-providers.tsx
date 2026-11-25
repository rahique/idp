"use client";

import type { ReactNode } from "react";
import { Toaster } from "@/components/base/toast/toast";
import { AuthProvider } from "@/features/auth/auth-provider";
import { ServicesProvider } from "./services-provider";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <ServicesProvider>{children}</ServicesProvider>
      {/* Top so toasts never cover the Shelf Builder's sticky Save bar at the bottom. */}
      <Toaster position="top-end" />
    </AuthProvider>
  );
}
