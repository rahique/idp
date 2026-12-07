#!/usr/bin/env node
/**
 * Creates the pairing code for one ESP32 box and (with --write) registers it
 * in the Realtime Database so it can be connected from the dashboard.
 *
 *   node scripts/provision-device.mjs                         # new ID + code, dry run
 *   node scripts/provision-device.mjs --device FRIDGE-A1B2    # use the ESP32's own ID
 *   node scripts/provision-device.mjs --device FRIDGE-A1B2 --device-uid <firebase uid> --write
 *   node scripts/provision-device.mjs --device FRIDGE-A1B2 --secret 7K9P2Q   # keep the board's own code
 *
 * --secret      Use this secret instead of a new one. The firmware shows its pairing code
 *               (FRIDGE-A1B2-<secret>) on its display; pass that secret so the code on the
 *               display keeps working once the box is registered in Firebase.
 * --device-uid  Firebase Auth UID the ESP32 signs in as; the security rules only let
 *               that account write devices/{deviceId} (see docs/DEPLOYMENT.md).
 * --write       Store deviceClaims/{deviceId}. Needs FIREBASE_SERVICE_ACCOUNT_BASE64 and
 *               FIREBASE_DATABASE_URL (e.g. from .env.local: node --env-file=.env.local ...).
 *
 * Only the hash of the secret is stored. Print the code on the box label; it cannot be
 * recovered later (run again to issue a new one, which replaces the old claim).
 */
import { parseArgs } from "node:util";
import { buildClaim, DEVICE_ID_PATTERN, generateDeviceId, generateSecret, pairingCode } from "./lib/pairing-code.mjs";

const { values } = parseArgs({
  options: {
    device: { type: "string" },
    "device-uid": { type: "string" },
    secret: { type: "string" },
    prefix: { type: "string", default: "FRIDGE" },
    write: { type: "boolean", default: false },
    help: { type: "boolean", short: "h", default: false },
  },
});

if (values.help) {
  console.log("Usage: node scripts/provision-device.mjs [--device ID] [--secret XXXXXX] [--device-uid UID] [--prefix FRIDGE] [--write]");
  process.exit(0);
}

const deviceId = (values.device ?? generateDeviceId(values.prefix)).toUpperCase();
if (!DEVICE_ID_PATTERN.test(deviceId)) {
  console.error(`Device ID "${deviceId}" must look like FRIDGE-A1B2 (letters, dash, 4 letters/digits).`);
  process.exit(1);
}

const secret = (values.secret ?? generateSecret()).toUpperCase();
if (!/^[A-Z0-9]{6}$/.test(secret)) {
  console.error(`Secret "${secret}" must be 6 letters or digits, like the end of FRIDGE-A1B2-7K9P2Q.`);
  process.exit(1);
}
const claim = buildClaim(secret, values["device-uid"]);

console.log(`Device ID     ${deviceId}`);
console.log(`Pairing code  ${pairingCode(deviceId, secret)}   <- print this on the box label`);
console.log(`Claim record  deviceClaims/${deviceId} = ${JSON.stringify(claim)}`);

if (!values.write) {
  console.log("\nDry run: nothing stored. Add --write to register this device.");
  process.exit(0);
}

const { FIREBASE_SERVICE_ACCOUNT_BASE64: serviceAccount, FIREBASE_DATABASE_URL: databaseURL } = process.env;
if (!serviceAccount || !databaseURL) {
  console.error("\n--write needs FIREBASE_SERVICE_ACCOUNT_BASE64 and FIREBASE_DATABASE_URL in the environment.");
  process.exit(1);
}

const { cert, initializeApp } = await import("firebase-admin/app");
const { getDatabase } = await import("firebase-admin/database");
const app = initializeApp({
  credential: cert(JSON.parse(Buffer.from(serviceAccount, "base64").toString("utf8"))),
  databaseURL,
});
await getDatabase(app).ref(`deviceClaims/${deviceId}`).set(claim);
console.log(`\nStored deviceClaims/${deviceId}. The box can now be connected with its pairing code.`);
process.exit(0);
