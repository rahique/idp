"use client";

import {
  RiAddLine,
  RiAlarmWarningLine,
  RiDoorOpenLine,
  RiInboxLine,
  RiPulseLine,
  RiSignalWifiOffLine,
  RiStackLine,
  RiTempColdLine,
} from "@remixicon/react";
import { ButtonLink } from "@/components/base/buttons/button";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { Board } from "@/components/boards/board";
import { EmptyState } from "@/components/boards/empty-state";
import { StatBoard } from "@/components/boards/stat-board";
import { PageHeader } from "@/components/layout/page-header";
import type { Box } from "@/core/domain/box";
import { summarizeFleet } from "@/core/services/fleet-summary";
import { visibleAlerts } from "@/core/services/visibility";
import { ActiveAlertList } from "@/features/alerts/components/active-alert-list";
import { useBoxes } from "@/features/boxes/hooks/use-boxes";
import { BoxCard } from "@/features/monitoring/components/box-card";
import { useFleetTelemetry } from "@/features/monitoring/hooks/use-fleet-telemetry";
import { useNow } from "@/hooks/use-now";
import { usePreferences, useTemperatureFormat } from "@/features/settings/hooks/use-preferences";
import { useServices } from "@/providers/services-provider";

const CONNECT_HREF = "/shelves?connect=1";

export function Overview() {
  const boxes = useBoxes();

  return (
    <>
      <PageHeader
        title="Overview"
        description="Live status of every box connected to your account."
        actions={
          <>
            <ButtonLink href="/shelves" variant="secondary" leadingIcon={RiStackLine}>
              Shelf Builder
            </ButtonLink>
            <ButtonLink href={CONNECT_HREF} leadingIcon={RiAddLine}>
              Connect box
            </ButtonLink>
          </>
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
        <FleetOverview boxes={boxes.data} />
      )}
    </>
  );
}

function FleetOverview({ boxes }: { boxes: Box[] }) {
  const services = useServices();
  const fleet = useFleetTelemetry(boxes.map((box) => box.id));
  const now = useNow();
  const { preferences } = usePreferences();
  const formatTemperature = useTemperatureFormat();
  const fleetSummary = services ? summarizeFleet(boxes, fleet.latest, services.alerts, now, preferences.temperatureUnit) : null;
  // Alert categories the user hid in Settings are neither listed nor counted.
  const summary = fleetSummary ? { ...fleetSummary, alerts: visibleAlerts(fleetSummary.alerts, preferences) } : null;
  const pending = !fleet.ready || !summary;

  const stat = (value: string | number) => (pending ? <Skeleton className="h-8 w-12" /> : value);

  return (
    <>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <StatBoard icon={RiInboxLine} label="Boxes" value={boxes.length} />
        <StatBoard icon={RiPulseLine} label="Online" value={stat(summary?.online ?? 0)} />
        <StatBoard
          icon={RiSignalWifiOffLine}
          label="Offline"
          value={stat(summary?.offline ?? 0)}
          tone={summary?.offline ? "attention" : "default"}
          detail="No reading for 2+ min"
        />
        <StatBoard
          icon={RiTempColdLine}
          label="Average temp."
          value={stat(formatTemperature(summary?.averageTemperatureC ?? null))}
          detail="Online boxes"
        />
        <StatBoard
          icon={RiDoorOpenLine}
          label="Open doors"
          value={stat(summary?.openDoors ?? 0)}
          tone={summary?.openDoors ? "attention" : "default"}
        />
        <StatBoard
          icon={RiAlarmWarningLine}
          label="Alerts now"
          value={stat(summary?.alerts.length ?? 0)}
          tone={summary?.alerts.some((a) => a.severity === "critical") ? "attention" : "default"}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_420px]">
        <div className="grid content-start gap-4 md:grid-cols-2">
          {boxes.map((box) => (
            <BoxCard key={box.id} box={box} />
          ))}
        </div>
        <Board
          title="Active alerts"
          actions={
            <ButtonLink href="/alerts" variant="ghost" size="small">
              View all
            </ButtonLink>
          }
          className="content-start self-start"
        >
          {pending ? <Skeleton className="h-24 w-full" /> : <ActiveAlertList alerts={summary.alerts} limit={6} />}
        </Board>
      </div>
    </>
  );
}
