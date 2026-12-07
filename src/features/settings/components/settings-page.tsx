"use client";

import { RiLogoutBoxRLine } from "@remixicon/react";
import { ThemeToggle } from "@/components/application/theme/theme-toggle";
import { Button } from "@/components/base/buttons/button";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { Switch } from "@/components/base/switch/switch";
import { toast } from "@/components/base/toast/toast";
import { Board } from "@/components/boards/board";
import { PageHeader } from "@/components/layout/page-header";
import { dataSource, deviceUrl } from "@/config/env";
import type { AlertCategory, UserPreferences } from "@/core/domain/preferences";
import type { TemperatureUnit } from "@/core/services/units";
import { useAuth } from "@/features/auth/auth-provider";
import { usePreferences } from "../hooks/use-preferences";

const CATEGORIES: { id: AlertCategory; label: string; description: string }[] = [
  { id: "temperature", label: "Temperature", description: "Too warm or too cold for the box's range." },
  { id: "door", label: "Door", description: "Door left open, and door opened/closed events." },
  { id: "shelf", label: "Shelf", description: "Tracked compartments becoming empty or refilled." },
  { id: "connectivity", label: "Connectivity", description: "A device has stopped sending readings." },
];

/** Every change is saved immediately; no Save button. */
export function SettingsPage() {
  const { user, signOut } = useAuth();
  const { preferences, ready, save } = usePreferences();

  async function update(next: UserPreferences) {
    try {
      await save(next);
      toast.success("Settings saved", { id: "settings-saved", duration: 2000 });
    } catch (cause) {
      toast.error("Couldn't save settings", { description: cause instanceof Error ? cause.message : undefined });
    }
  }

  return (
    <>
      <PageHeader title="Settings" description="Changes are saved as you make them." />

      <div className="grid gap-4 xl:grid-cols-2">
        <Board title="Profile">
          <dl className="grid grid-cols-[140px_1fr] gap-y-2 text-body-2-regular">
            <dt className="text-text-tertiary">Signed in as</dt>
            <dd className="text-text-primary" dir="ltr">
              {dataSource === "firebase" ? (user?.email ?? "—") : "Local user (no account without Firebase)"}
            </dd>
            <dt className="text-text-tertiary">Data source</dt>
            <dd className="text-text-primary">
              {dataSource === "firebase" && "Firebase Realtime Database"}
              {dataSource === "device" && (
                <>
                  ESP32 on the local network, <bdi dir="ltr">{deviceUrl}</bdi>
                </>
              )}
            </dd>
          </dl>
          {dataSource === "firebase" && (
            <Button variant="secondary" leadingIcon={RiLogoutBoxRLine} onClick={() => void signOut()} className="self-start">
              Sign out
            </Button>
          )}
        </Board>

        <Board title="Appearance">
          <p className="text-body-2-regular text-text-secondary">Light or dark theme for this browser.</p>
          <ThemeToggle appearance="segmented" className="self-start" />
        </Board>

        <Board title="Temperature unit">
          <p className="text-body-2-regular text-text-secondary">
            Used everywhere temperatures are shown or entered. Readings are always stored in °C.
          </p>
          <SegmentedControl
            aria-label="Temperature unit"
            selectedKeys={[preferences.temperatureUnit]}
            isDisabled={!ready}
            onSelectionChange={(keys) => {
              const next = [...keys][0] as TemperatureUnit | undefined;
              if (next && next !== preferences.temperatureUnit) void update({ ...preferences, temperatureUnit: next });
            }}
            className="self-start"
          >
            <SegmentedControlItem id="C">Celsius (°C)</SegmentedControlItem>
            <SegmentedControlItem id="F">Fahrenheit (°F)</SegmentedControlItem>
          </SegmentedControl>
        </Board>

        <Board title="Alerts to show">
          <p className="text-body-2-regular text-text-secondary">
            Hidden categories are left out of the overview, alert lists and event history. The conditions still happen.
          </p>
          <ul className="flex flex-col divide-y divide-separator-border">
            {CATEGORIES.map((category) => (
              <li key={category.id} className="flex items-center justify-between gap-4 py-3">
                <div className="flex flex-col">
                  <span className="text-body-medium text-text-primary">{category.label}</span>
                  <span className="text-body-2-regular text-text-tertiary">{category.description}</span>
                </div>
                <Switch
                  aria-label={`Show ${category.label.toLowerCase()} alerts`}
                  isSelected={preferences.alertCategories[category.id]}
                  isDisabled={!ready}
                  onChange={(shown) =>
                    void update({ ...preferences, alertCategories: { ...preferences.alertCategories, [category.id]: shown } })
                  }
                />
              </li>
            ))}
          </ul>
        </Board>
      </div>
    </>
  );
}
