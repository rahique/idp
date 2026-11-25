"use client";

import type { ReactNode } from "react";
import { Toaster } from "@/components/base/toast/toast";
import { AuthProvider } from "@/features/auth/auth-provider";
import { ServicesProvider } from "./services-provider";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <ServicesProvider>{children}</ServicesProvider>
      <Toaster />
    </AuthProvider>
  );
}
