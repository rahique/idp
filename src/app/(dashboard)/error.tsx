"use client";

import { useEffect } from "react";
import { RiErrorWarningLine, RiRefreshLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { EmptyState } from "@/components/boards/empty-state";

/** Shown when a dashboard page fails to render; the sidebar stays usable. */
export default function DashboardError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <EmptyState
      icon={RiErrorWarningLine}
      title="This page couldn't be shown"
      description="Something went wrong while loading it. Your boxes and settings are not affected."
      action={
        <Button leadingIcon={RiRefreshLine} onClick={() => retry()}>
          Try again
        </Button>
      }
    />
  );
}
