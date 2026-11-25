"use client";

import { RiAddLine, RiInboxLine } from "@remixicon/react";
import { ButtonLink } from "@/components/base/buttons/button";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { EmptyState } from "@/components/boards/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { useBoxes } from "@/features/boxes/hooks/use-boxes";
import { BoxCard } from "@/features/monitoring/components/box-card";

const CONNECT_HREF = "/shelves?connect=1";

export function Overview() {
  const boxes = useBoxes();

  return (
    <>
      <PageHeader
        title="Overview"
        description="Live status of every box connected to your account."
        actions={
          <ButtonLink href={CONNECT_HREF} leadingIcon={RiAddLine}>
            Connect box
          </ButtonLink>
        }
      />

      {boxes.status === "loading" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Skeleton className="h-56 rounded-3xl" />
        </div>
      ) : boxes.status === "error" ? (
        <p className="text-body-regular text-text-error-primary">Couldn&apos;t load your boxes: {boxes.error.message}</p>
      ) : boxes.data.length === 0 ? (
        <EmptyState
          icon={RiInboxLine}
          title="No boxes connected"
          description="Connect your first box with the code on its label."
          action={<ButtonLink href={CONNECT_HREF} leadingIcon={RiAddLine}>Connect box</ButtonLink>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {boxes.data.map((box) => (
            <BoxCard key={box.id} box={box} />
          ))}
        </div>
      )}
    </>
  );
}
