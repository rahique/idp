# ESP32 → Realtime Database data contract

For the step-by-step setup (account, provisioning, sign-in, sending, offline buffering, tests), see [ESP32-INTEGRATION.md](./ESP32-INTEGRATION.md).

**Status: provisional** (decision D-005). This is the format the dashboard reads today. If the firmware already uses something else, tell us. Only two files in the dashboard need to change: `src/infrastructure/rtdb/paths.ts` and `telemetry-mapper.ts`.

## Where to write

| Path | What | How |
|---|---|---|
| `devices/{deviceId}/latest` | The newest reading | Overwrite (`set`) on every reading |
| `devices/{deviceId}/readings/{timestamp}` | History, including readings buffered while offline | `PUT` one reading, or `PATCH` a batch, keyed by its `timestamp` (add `_1`, `_2` … for several in the same second) |

`deviceId` is the box's ID, e.g. `FRIDGE-A1B2`: uppercase letters, a dash, then 4 letters or digits. It must match the ID the box was provisioned with (`scripts/provision-device.mjs`).

The ESP32 must sign in with its own Firebase Auth account (email/password). The security rules only let that account (`deviceClaims/{deviceId}/deviceUid`) write under `devices/{deviceId}`.

## Reading format

```json
{
  "temperature": 4.2,
  "temperatures": [4.1, 4.2, null, 3.9, 4.0],
  "airTemperature": 4.6,
  "humidity": 55.2,
  "doorOpen": false,
  "shelfFilled": true,
  "compartmentsFilled": { "0-0": true, "0-1": false, "1-2": null },
  "tempWarning": "none",
  "timestamp": 1795600000
}
```

| Field | Type | Required | Meaning |
|---|---|---|---|
| `timestamp` | number | **yes** | When the sensor took the reading, as **Unix seconds**. Keep the original time when uploading buffered readings later. |
| `temperature` | number or null | no | °C. With several probes, the warmest one |
| `temperatures` | array of number or null | no | One value per probe in the box, probe 1 first, in °C. `null` = that probe gave no reading. The dashboard checks every probe against the range: the box is too warm if any probe is above it, too cold if any is below it. |
| `airTemperature` | number or null | no | °C from the humidity sensor (DHT22). Shown only; it raises no alerts |
| `humidity` | number or null | no | Relative humidity, 0–100 %. A value outside that range is dropped |
| `doorOpen` | boolean | no | `true` = open |
| `shelfFilled` | boolean | no | One sensor for the whole shelf |
| `compartmentsFilled` | object | no | One sensor per compartment. Keys are `"row-column"` counted from 0 (`"1-2"` is compartment **B3** in the Shelf Builder). `null` means no reading. |
| `tempWarning` | `"low"` / `"high"` / `"none"` | no | The device's own threshold warning, over every probe (`"high"` wins over `"low"`). The dashboard also checks its own range. |

**Missing fields:**
- A field that's left out shows as "No data" or "Unknown". It is never treated as empty or closed.
- A reading without a valid `timestamp` is ignored.

## Timing

- **Interval:** write at least every **2 minutes**. Otherwise the box shows as offline.
- **History:** the `readings` history is queried by `timestamp`. The rules add the index.
- **Duplicates:** because history is keyed by timestamp, retrying an upload overwrites the same record and never creates a duplicate.
