# Deploying IDP Fridge

This guide takes the dashboard from local device mode (one ESP32 on your network) to Firebase and the internet. It assumes the Firebase project doesn't exist yet. Each step says how to check that it worked.

## 1. Create the Firebase project

1. Go to <https://console.firebase.google.com> and click **Add project**. The free **Spark** plan is enough.
2. Turn on **Authentication → Sign-in method → Email/Password**.
3. In **Authentication → Users**, click **Add user** to create:
   - your own account, for the dashboard
   - one account per ESP32 (e.g. `fridge-a1b2@devices.local` with a long random password). Copy each device account's **User UID**; you need it in step 4.
4. Click **Realtime Database → Create database**. Pick a location close to you and start in **locked mode**.
5. In **Realtime Database → Rules**, paste [`database.rules.json`](../database.rules.json) and click **Publish**.

These rules let:
- an ESP32 write only its own `devices/{deviceId}`, after signing in as its device account
- a signed-in user read only their own data and the devices they paired
- only the server read `deviceClaims` and `rateLimits`

Before publishing, make sure the ESP32 firmware signs in with its device account. Firmware that writes without signing in will be rejected.

## 2. Get the keys

| Value | Where | Goes into |
|---|---|---|
| Web app config (`apiKey`, `authDomain`, `databaseURL`, `projectId`, `appId`) | Project settings → General → Your apps → add a **Web** app | `NEXT_PUBLIC_FIREBASE_*` |
| Service account key (JSON file) | Project settings → Service accounts → **Generate new private key** | `FIREBASE_SERVICE_ACCOUNT_BASE64` (base64 of the file) |
| Database URL | Realtime Database page, top of the data view | `NEXT_PUBLIC_FIREBASE_DATABASE_URL` and `FIREBASE_DATABASE_URL` |

Base64-encode the service account file:

```bash
# macOS / Linux / Git Bash
base64 -w0 service-account.json
# PowerShell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("service-account.json"))
```

**Keep the service account secret:**
- Never commit it.
- Never prefix it with `NEXT_PUBLIC_`.
- Delete the downloaded JSON file once it's encoded.

## 3. Run locally against Firebase

```bash
cp .env.example .env.local   # fill in every value, and set NEXT_PUBLIC_DATA_SOURCE=firebase
npm run dev
```

**Check:**
- `http://localhost:3000/api/health` shows `"dataSource":"firebase","adminConfigured":true`.
- The "Live readings straight from the ESP32" banner is gone, and `/login` signs you in with your own account.

## 4. Register each box

[ESP32-INTEGRATION.md](./ESP32-INTEGRATION.md) walks through the whole device side step by step: firmware settings, sign-in, sending readings and offline buffering. The short version is below.

For each ESP32, run:

```bash
node --env-file=.env.local scripts/provision-device.mjs --device FRIDGE-A1B2 --device-uid <device account UID> --write
```

- Use the ID the firmware uses (`--device`). Without `--device`, the script makes one up.
- Print the **pairing code** it outputs (e.g. `FRIDGE-A1B2-7K9P2Q`) on the box label. Only a hash is stored, so the code can't be shown again. Running the script again issues a new code.
- Run it without `--write` first to see what it will do. Nothing is stored in that case.

**Check:** in the dashboard, go to **Shelf Builder → Connect box** and enter the code. The box appears and its readings arrive within a minute.

## 5. Deploy to Vercel

1. Push the repository to GitHub, then on <https://vercel.com> click **Add New → Project** and import it. The framework is detected as Next.js.
2. Under **Settings → Environment Variables**, add every variable from `.env.local`, for Production and Preview.
3. Deploy.
4. Back in Firebase, under **Authentication → Settings → Authorized domains**, add your `*.vercel.app` domain. Otherwise sign-in fails.

**Check:** on the deployed URL:
- `/api/health` shows `firebase` and `adminConfigured: true`
- you can sign in
- your boxes appear

## 6. Before you rely on it

- [ ] Each ESP32 reports at least every 2 minutes, or raise `DEFAULT_STALE_AFTER_MS` in `src/core/services/connection-status.ts`.
- [ ] The firmware's data matches [ESP32-DATA-CONTRACT.md](./ESP32-DATA-CONTRACT.md) (field names, timestamp unit), and the tests in [ESP32-INTEGRATION.md](./ESP32-INTEGRATION.md#step-12-final-tests) pass.
- [ ] The rules are published, and a signed-out request to `devices/` is refused. Test this in the Rules **Playground**.
- [ ] Each box's temperature range is set (box page → **Edit box**).
- [ ] `npm test`, `npm run lint` and `npm run build` pass on the commit you deploy.

## What is not covered

- **Push notifications:** alerts are shown while the dashboard is open. Sending email or push notifications needs a scheduled server job (Firebase Functions on the Blaze plan, or a Vercel cron), and that doesn't exist yet. See decision D-023.
- **Firebase setup hasn't been tested:** everything above was written against the Firebase SDKs but couldn't be run against a real project during development. Run the checks in each step.
