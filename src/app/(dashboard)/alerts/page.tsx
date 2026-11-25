import type { Metadata } from "next";
import { PlannedPage } from "@/components/layout/planned-page";

export const metadata: Metadata = { title: "Alerts" };

export default function AlertsPage() {
  return (
    <PlannedPage
      title="Alerts"
      description="Temperature, door, shelf and connectivity events."
      plan="Alert feed driven by the alert engine in src/core/alerts (Phase 6)."
    />
  );
}
