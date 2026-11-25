import { dataSource } from "@/config/env";

/** Makes it impossible to mistake generated demo data for real sensor readings. */
export function DataSourceBanner() {
  if (dataSource !== "mock") return null;
  return (
    <div
      role="status"
      className="rounded-xl border border-border-button-default bg-background-secondary-default px-4 py-2 text-body-2-regular text-text-secondary"
    >
      Demo mode: showing generated data, not your ESP32. Set <code>NEXT_PUBLIC_DATA_SOURCE=firebase</code> to use the
      Realtime Database.
    </div>
  );
}
