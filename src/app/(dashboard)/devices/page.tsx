import type { Metadata } from "next";
import { PlannedPage } from "@/components/layout/planned-page";

export const metadata: Metadata = { title: "Devices" };

export default function DevicesPage() {
  return (
    <PlannedPage
      title="Devices"
      description="ESP32 units paired with your boxes."
      plan="Device list with last-seen time, firmware version and unpairing (Phase 5)."
    />
  );
}
