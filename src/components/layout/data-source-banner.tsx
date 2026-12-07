import { dataSource, deviceUrl } from "@/config/env";
import { cx } from "@/utils/cx";

const BANNER_CLASS =
  "rounded-xl border border-border-button-default bg-background-secondary-default px-4 py-2 text-body-2-regular text-text-secondary";

/** Makes clear that, in device mode, readings come straight from the board and nothing is stored. */
export function DataSourceBanner() {
  if (dataSource === "device" && !deviceUrl) {
    return (
      <div role="alert" className={cx(BANNER_CLASS, "border-border-error-default text-text-error-primary")}>
        No ESP32 address set. Add <code dir="ltr">NEXT_PUBLIC_DEVICE_URL=http://&lt;board-ip&gt;</code> to{" "}
        <code dir="ltr">.env.local</code> (the IP is on the board&apos;s display), then restart <code dir="ltr">npm run dev</code>.
      </div>
    );
  }
  if (dataSource === "device") {
    return (
      <div role="status" className={BANNER_CLASS}>
        Live readings straight from the ESP32 at <code dir="ltr">{deviceUrl}</code>. Nothing is saved to a database;
        history only covers what the board still holds in memory.
      </div>
    );
  }
  return null;
}
