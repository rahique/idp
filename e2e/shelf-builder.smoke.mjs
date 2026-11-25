/**
 * Browser smoke test for connecting boxes and the Shelf Builder (demo mode).
 *
 *   npm run build && npx next start -p 3200   (in another terminal)
 *   BASE_URL=http://localhost:3200 npm run e2e
 *
 * Uses the locally installed Microsoft Edge (or Chrome via E2E_CHANNEL=chrome),
 * so no browser download is needed. Screenshots go to e2e/screenshots/.
 */
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3200";
const SHOTS = fileURLToPath(new URL("./screenshots/", import.meta.url));
mkdirSync(SHOTS, { recursive: true });

const failures = [];
const step = async (name, fn) => {
  try {
    await fn();
    console.log(`ok   ${name}`);
  } catch (error) {
    failures.push(name);
    console.log(`FAIL ${name}\n     ${String(error.message).split("\n")[0]}`);
    await page.screenshot({ path: `${SHOTS}fail-${failures.length}.png`, fullPage: true }).catch(() => {});
  }
};
const expect = (condition, message) => {
  if (!condition) throw new Error(message);
};

const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const consoleErrors = [];
page.on("console", (msg) => msg.type() === "error" && consoleErrors.push(msg.text()));
page.on("pageerror", (error) => consoleErrors.push(error.message));

const dialog = () => page.getByRole("dialog");
const boxBoard = (name) => page.locator("section").filter({ has: page.getByRole("heading", { name }) });

await step("overview shows the demo box with its shelf status", async () => {
  await page.goto(BASE_URL);
  await page.getByText("Medicine Fridge").first().waitFor();
  await page.getByText(/Main shelf: (Filled|Empty)/).first().waitFor();
  await page.getByRole("status").filter({ hasText: "Demo mode" }).waitFor();
  await page.screenshot({ path: `${SHOTS}overview.png`, fullPage: true });
});

await step("Connect box from the overview opens the dialog on the Shelf Builder", async () => {
  await page.getByRole("link", { name: "Connect box" }).first().click();
  await page.waitForURL("**/shelves");
  await dialog().getByText("Connect a box").waitFor();
});

await step("validates the code and the shelf before connecting", async () => {
  await dialog().getByLabel("Pairing code").fill("hello");
  await dialog().getByLabel("Shelf name").fill("");
  await dialog().getByRole("button", { name: "Connect box" }).click();
  await dialog().getByText("not in the expected format").waitFor();
  await dialog().getByText("Give the shelf a name.").waitFor();
});

await step("connects a second box with its shelf set up", async () => {
  await dialog().getByLabel("Pairing code").fill("fridge-c3d4-abc123");
  await dialog().getByLabel("Box name").fill("Food Storage");
  await dialog().getByLabel("Shelf name").fill("Top shelf");
  await dialog().getByRole("textbox", { name: "Capacity" }).fill("20");
  await dialog().getByLabel("What's stored").fill("Yoghurt");
  await page.screenshot({ path: `${SHOTS}connect-dialog.png` });
  await dialog().getByRole("button", { name: "Connect box" }).click();
  await dialog().waitFor({ state: "detached" });
  await boxBoard("Food Storage").getByText("Yoghurt").waitFor();
  await boxBoard("Food Storage").getByText("20 items").waitFor();
});

await step("edits a shelf and turns off its empty/filled signal", async () => {
  await boxBoard("Food Storage").getByRole("button", { name: "Edit Top shelf" }).click();
  await dialog().getByRole("textbox", { name: "Capacity" }).fill("0");
  await dialog().getByRole("button", { name: "Save shelf" }).click();
  await dialog().getByText("at least 1").waitFor();
  await dialog().getByRole("textbox", { name: "Capacity" }).fill("24");
  await dialog().getByLabel("Notes").fill("Check dates on Mondays");
  await dialog().getByRole("switch", { name: "Track empty / filled" }).click({ force: true });
  await dialog().getByRole("button", { name: "Save shelf" }).click();
  await dialog().waitFor({ state: "detached" });
  await boxBoard("Food Storage").getByText("Ignored").waitFor();
  await boxBoard("Food Storage").getByText("24 items").waitFor();
  await page.screenshot({ path: `${SHOTS}shelf-builder.png`, fullPage: true });
});

await step("ignored shelf shows no status on the overview; door and temperature still shown", async () => {
  await page.goto(BASE_URL);
  const card = page.getByRole("link").filter({ hasText: "Food Storage" });
  await card.waitFor();
  expect((await card.getByText(/Top shelf:/).count()) === 0, "ignored shelf still shows a status");
  await card.getByText(/Door (open|closed)/).waitFor();
  await card.getByText(/Normal|Too warm|Too cold/).waitFor();
});

await step("settings persist across a reload", async () => {
  await page.reload();
  await page.getByText("Food Storage").first().waitFor();
  await page.goto(`${BASE_URL}/shelves`);
  await boxBoard("Food Storage").getByText("Check dates on Mondays").waitFor();
});

await step("box page: edit thresholds with validation", async () => {
  await page.goto(`${BASE_URL}/boxes/FRIDGE-C3D4`);
  await page.getByRole("button", { name: "Edit box" }).click();
  await dialog().getByRole("textbox", { name: "Minimum (°C)" }).fill("10");
  await dialog().getByRole("textbox", { name: "Maximum (°C)" }).fill("5");
  await dialog().getByRole("button", { name: "Save changes" }).click();
  await dialog().getByText("higher than the minimum").waitFor();
  await dialog().getByRole("textbox", { name: "Maximum (°C)" }).fill("14");
  await dialog().getByRole("button", { name: "Save changes" }).click();
  await dialog().waitFor({ state: "detached" });
  await page.getByText("Range 10.0°C to 14.0°C").waitFor();
  await page.locator(".recharts-line").first().waitFor();
  await page.screenshot({ path: `${SHOTS}box-detail.png`, fullPage: true });
});

await step("box page: remove after confirmation returns to the overview", async () => {
  await page.getByRole("button", { name: "Remove" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Remove box" }).click();
  await page.waitForURL(BASE_URL + "/");
  await page.getByText("Medicine Fridge").first().waitFor();
  expect((await page.getByRole("link").filter({ hasText: "Food Storage" }).count()) === 0, "removed box still listed");
});

await step("old /boxes link redirects to the Shelf Builder", async () => {
  await page.goto(`${BASE_URL}/boxes`);
  await page.waitForURL("**/shelves");
});

await step("no console errors", async () => {
  expect(consoleErrors.length === 0, consoleErrors.slice(0, 3).join(" | "));
});

await browser.close();
console.log(failures.length ? `\n${failures.length} step(s) failed` : "\nall steps passed");
process.exit(failures.length ? 1 : 0);
