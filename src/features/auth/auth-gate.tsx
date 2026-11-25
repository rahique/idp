"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/base/spinner/spinner";
import { useAuth } from "./auth-provider";

/**
 * Client-side route guard for the dashboard. It only controls navigation:
 * actual data access is enforced by the Realtime Database security rules.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "signed-out") router.replace("/login");
  }, [status, router]);

  if (status !== "signed-in") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background-full">
        <Spinner size="lg" />
      </div>
    );
  }
  return children;
}
