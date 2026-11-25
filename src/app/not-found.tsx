import type { Metadata } from "next";
import { RiCompass3Line } from "@remixicon/react";
import { ButtonLink } from "@/components/base/buttons/button";
import { EmptyState } from "@/components/boards/empty-state";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background-full p-4">
      <div className="w-full max-w-md">
        <EmptyState
          icon={RiCompass3Line}
          title="Page not found"
          description="This address doesn't match any page."
          action={<ButtonLink href="/">Go to the overview</ButtonLink>}
        />
      </div>
    </main>
  );
}
