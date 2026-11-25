import type { Metadata } from "next";
import { PlannedPage } from "@/components/layout/planned-page";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <PlannedPage
      title="Settings"
      description="Profile, theme, temperature unit and notifications."
      plan="Profile, °C/°F preference, notification preferences and default layout (Phase 7)."
    />
  );
}
