# ESP32 + Firebase integration: step by step

This guide covers what the ESP32 firmware project has to do so that its data appears in the dashboard. Work through it in order; each step ends with a check.

- **Exact field reference:** [ESP32-DATA-CONTRACT.md](./ESP32-DATA-CONTRACT.md)
- **Firebase project and Vercel setup:** [DEPLOYMENT.md](./DEPLOYMENT.md). Do its steps 1–2 first.

```
 ESP32 ──sign in──▶ Firebase Auth
   │
   └──HTTPS──▶ Realtime Database
                 devices/FRIDGE-A1B2/latest              ◀── dashboard (live status)
                 devices/FRIDGE-A1B2/readings/<time>     ◀── dashboard (charts, history, events)
```

The ESP32 only **writes** these two places. It never reads the dashboard's data, and it doesn't call the dashboard's API.

---

## Step 1: Choose the box's device ID

Every box has one ID, used everywhere: firmware, Firebase, the pairing code and the dashboard.

- Format: **uppercase letters, a dash, then 4 letters or digits**, e.g. `FRIDGE-A1B2`.
- Choose it yourself, or leave `DEVICE_ID` empty: the firmware then uses the last two bytes of the WiFi MAC address and prints the ID at boot.
- The same ID must be used in step 3 (provisioning) and in the firmware.

**Check:** the ID matches `^[A-Z]+-[A-Z0-9]{4}$`.

---

## Step 2: Create the ESP32's Firebase account

The database rules accept writes only from a signed-in device, and only to its own ID.

1. Open Firebase console → **Authentication** → **Users** → **Add user**.
2. **Email:** something like `fridge-a1b2@devices.local`. It doesn't need to be a real mailbox.
3. **Password:** a long random one (20+ characters).
4. Copy the account's **User UID**.

**Check:** the user appears in the list with a UID.

---

## Step 3: Register the box and get its pairing code

On your computer, in the dashboard project, with `.env.local` filled in (see DEPLOYMENT.md):

```bash
node --env-file=.env.local scripts/provision-device.mjs --device FRIDGE-A1B2 --device-uid <UID from step 2> --write
```

Example output:

```
Device ID     FRIDGE-A1B2
Pairing code  FRIDGE-A1B2-7K9P2Q   <- print this on the box label
Stored deviceClaims/FRIDGE-A1B2.
```

- **Write the pairing code on the box label.** It's what you type into **Connect box** in the dashboard.
- Only a hash of the code is stored, so it can't be looked up later. Running the command again issues a new code and the old one stops working.
- Run it without `--write` to preview without storing anything.

**Check:** Realtime Database shows `deviceClaims/FRIDGE-A1B2`, containing `secretHash` and `deviceUid`.

---

## Step 4: Put the settings into the firmware

| Setting | Where to find it | Example |
|---|---|---|
| Device ID | Step 1 | `FRIDGE-A1B2` |
| Device email / password | Step 2 | `fridge-a1b2@devices.local` |
| Web API key | Project settings → General → Web app → `apiKey` | `AIza...` |
| Database URL | Realtime Database page (top of the data view) | `https://<project>-default-rtdb.<region>.firebasedatabase.app` |
| WiFi SSID / password | Your network | |

Keep them in a separate header file that is **not** committed to git (e.g. `secrets.h`, listed in `.gitignore`).

The Web API key is not secret; the device password is. Anyone who has it can write fake readings for this box. If it leaks, change it in Firebase → Authentication.

---

## Step 5: Get the real time (NTP) before taking readings

Every reading carries the time it was **measured**. That time is what lets offline readings land in the right place on the charts.

```cpp
#include <time.h>

configTime(0, 0, "pool.ntp.org", "time.google.com");   // UTC
time_t now = 0;
while ((now = time(nullptr)) < 1700000000) delay(200); // wait until the clock is set
```

- Use **UTC Unix time in seconds** (`time(nullptr)`). The dashboard converts it to local time.
- **Don't store readings until the clock is set.** With a DS3231 clock module the firmware can also start without internet; without one it waits for the first connection.

**Check:** `time(nullptr)` prints a value around `17xxxxxxxx`.

---

## Step 6: Sign in to Firebase

Use either an Arduino Firebase library (e.g. mobizt's *FirebaseClient*) with **email/password** sign-in, or plain HTTPS as shown here.

**Sign in:**

```
POST https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=<WEB_API_KEY>
Content-Type: application/json

{"email":"fridge-a1b2@devices.local","password":"<password>","returnSecureToken":true}
```

Keep `idToken` and `refreshToken` from the response. The `idToken` expires after **1 hour** (`expiresIn` = 3600).

**Refresh about 5 minutes before it expires:**

```
POST https://securetoken.googleapis.com/v1/token?key=<WEB_API_KEY>
Content-Type: application/x-www-form-urlencoded

grant_type=refresh_token&refresh_token=<refreshToken>
```

The response holds a new `id_token` and `refresh_token`.

For HTTPS on the ESP32, use `WiFiClientSecure`. The firmware verifies against the root certificates that ship with the ESP32 core.

**Check:** the sign-in returns HTTP 200 with an `idToken`.

---

## Step 7: Build a reading

```json
{
  "timestamp": 1795600000,
  "temperature": 4.2,
  "temperatures": [4.1, 4.2, null, 3.9, 4.0],
  "airTemperature": 4.6,
  "humidity": 55.2,
  "doorOpen": false,
  "shelfFilled": true,
  "tempWarning": "none"
}
```

| Field | Required | Rule |
|---|---|---|
| `timestamp` | **yes** | Unix seconds (UTC) when the sensors were read |
| `temperature` | no | °C as a number (`4.2`), or `null` if the sensor failed |
| `temperatures` | no | One value per probe, probe 1 first; `null` for a probe that failed. `temperature` is then the warmest |
| `airTemperature`, `humidity` | no | From the DHT22: °C and % |
| `doorOpen` | no | `true` = open, `false` = closed |
| `shelfFilled` | no | Use this if there is **one sensor for the whole shelf** |
| `compartmentsFilled` | no | Use this if there is **one sensor per compartment** (see below) |
| `tempWarning` | no | `"low"`, `"high"` or `"none"`, if the ESP32 checks its own temperature limits |

**Missing sensors:** leave the field out. The dashboard then shows "No data" instead of guessing.

**Per-compartment sensors:** keys are `"row-column"`, counted from 0. They must match the grid you draw in the Shelf Builder:

```
            column 0   column 1   column 2
  row 0  →   "0-0" A1   "0-1" A2   "0-2" A3
  row 1  →   "1-0" B1   "1-1" B2   "1-2" B3
```

```json
"compartmentsFilled": { "0-0": true, "0-1": false, "0-2": true, "1-0": true, "1-1": true, "1-2": null }
```

`null` means no reading for that compartment. Compartments you set to **Ignored** in the Shelf Builder can still be sent; the dashboard skips them.

---

## Step 8: Send each reading

Make two requests, using the same JSON body for both:

```
PUT https://<DATABASE_URL>/devices/FRIDGE-A1B2/readings/1795600000.json?auth=<idToken>
PUT https://<DATABASE_URL>/devices/FRIDGE-A1B2/latest.json?auth=<idToken>
```

- `readings/<timestamp>` is the history. Using the **timestamp as the key** means a retry overwrites the same record instead of creating a duplicate. If you could take two readings in the same second, add a counter (`1795600000_1`).
- `latest` is the live status. **Only ever write the newest reading here**, never an older buffered one.
- Success is **HTTP 200**. A 401 means the token is missing or expired: refresh it and retry. A 403 is permission denied; check steps 2–3 (wrong UID, or wrong device ID in the path).

**Check:** Firebase console → Realtime Database shows `devices/FRIDGE-A1B2/latest` updating, and new keys appearing under `readings`.

---

## Step 9: Get the timing right

| What | When |
|---|---|
| Regular reading | Every **30–60 seconds**, and **never more than 2 minutes** apart. After 2 minutes without data the dashboard marks the box **Offline**. |
| Door opens or closes | **Immediately**, as an extra reading. Otherwise short openings fall between two regular readings and are missed. |
| A compartment changes empty ↔ filled | Immediately as well, if you can detect it. |

---

## Step 10: Buffer readings while offline (LittleFS)

```
take reading
├─ online and signed in?
│    ├─ yes → 1. upload any buffered readings (below)
│    │        2. PUT readings/<timestamp>  and  PUT latest
│    └─ no  → append the reading as one JSON line to /buffer.jsonl in LittleFS
```

**Uploading the buffer** sends them all in one request, keyed by timestamp:

```
PATCH https://<DATABASE_URL>/devices/FRIDGE-A1B2/readings.json?auth=<idToken>

{
  "1795600000": { "timestamp": 1795600000, "temperature": 4.1, "doorOpen": false, "shelfFilled": true },
  "1795600060": { "timestamp": 1795600060, "temperature": 4.3, "doorOpen": true,  "shelfFilled": true }
}
```

- **Delete the buffer file only after HTTP 200.** On any error, keep it and try again next time.
- **Large backlogs:** upload in chunks (e.g. 100 readings per request) and remove each chunk after it succeeds.
- **Keep the original `timestamp`** of each buffered reading. Never replace it with the upload time.
- **Don't write buffered readings to `latest`.** Only the current reading goes there.
- **Storage limits:** cap the buffer size. If LittleFS fills up, drop the oldest lines first.

---

## Step 11: Connect the box in the dashboard

1. Sign in to the dashboard.
2. Go to **Shelf Builder** → **Connect box**.
3. Enter the pairing code from the label (e.g. `FRIDGE-A1B2-7K9P2Q`), a name, and the shelf's rows and columns.
4. Click **Connect box**.

**Check:** the box shows **Online** with the real temperature and door state within a minute.

---

## Step 12: Final tests

| Test | Expected in the dashboard |
|---|---|
| Open the door for 5 s | "Door open" on the box card; "Door opened" / "Door closed" on Alerts & events |
| Warm the sensor above the box's maximum | "Too warm" and a critical alert |
| Unplug the ESP32 for 3 minutes | Box shows **Offline** (and an alert) |
| Turn WiFi off for 10 minutes, then on again | Box page history fills the gap at the original times |
| Empty a tracked compartment (per-compartment sensors) | That compartment shows **Empty**, plus a "… is empty" alert |
| Empty an **Ignored** compartment | Nothing changes, no alert |

---

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| `403 Permission denied` on write | Device signed in with the wrong account, `deviceUid` not set in step 3, or the device ID in the URL differs from the provisioned one |
| `401` on write | `idToken` expired; refresh it (step 6) |
| Box always **Offline** | Readings more than 2 minutes apart, or `timestamp` in milliseconds or wrong (check NTP) |
| History in the wrong place or in 1970 | `timestamp` not set from NTP, or sent in milliseconds instead of seconds |
| "No data" for door/shelf | Field name misspelled or missing (`doorOpen`, `shelfFilled`, `compartmentsFilled`) |
| Pairing code rejected | Typo, a newer code issued since, or the box is already connected to another account |
| Compartment status on the wrong cell | `compartmentsFilled` keys don't match the grid; rows and columns count from 0 |

---

## Changing the format

If the firmware already sends a different format, the dashboard adapts in two files:

- `src/infrastructure/rtdb/paths.ts`: where it reads
- `src/infrastructure/rtdb/telemetry-mapper.ts`: field names and the timestamp unit

Update [ESP32-DATA-CONTRACT.md](./ESP32-DATA-CONTRACT.md) at the same time, so the firmware and the dashboard stay in agreement.
