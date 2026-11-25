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
const expectValue = async (locator, value) => {
  const actual = await locator.inputValue();
  if (actual !== value) throw new Error(`expected "${value}", got "${actual}"`);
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
  await page.screenshot({ path: `${SHOTS}connect-dialog-errors.png` });
  await dialog().getByRole("button", { name: "Connect box" }).click();
  await dialog().getByText("not in the expected format").waitFor();
  await dialog().getByText("Give the shelf a name.").waitFor();
});

const editor = () => page.locator("main");
const separator = (axis, index) => page.locator(`[role="separator"][data-axis="${axis}"][data-index="${index}"]`);
const valueNow = async (locator) => Number(await locator.getAttribute("aria-valuenow"));
const chooseBox = async (name) => {
  await page.getByRole("button", { name: /Box/ }).filter({ hasText: /·/ }).first().click();
  await page.getByRole("option", { name: new RegExp(name) }).click();
  await page.getByRole("heading", { name: "Layout" }).waitFor();
};

await step("connects a second box with a 2 x 4 shelf", async () => {
  await dialog().getByLabel("Pairing code").fill("fridge-c3d4-abc123");
  await dialog().getByLabel("Box name").fill("Food Storage");
  await dialog().getByRole("textbox", { name: "Rows" }).fill("2");
  await dialog().getByRole("textbox", { name: "Columns" }).fill("4");
  await dialog().getByLabel("Shelf name").fill("Top shelf");
  for (const label of ["Pairing code", "Shelf name"]) {
    const invalid = await dialog().getByLabel(label).getAttribute("aria-invalid");
    expect(invalid !== "true", `${label} still marked invalid after it was fixed`);
  }
  await dialog().getByRole("textbox", { name: "Capacity" }).fill("20");
  await page.screenshot({ path: `${SHOTS}connect-dialog.png` });
  await dialog().getByRole("button", { name: "Connect box" }).click();
  await dialog().waitFor({ state: "detached" });
});

await step("Shelf Builder shows the new box's 2 x 4 grid", async () => {
  await chooseBox("Food Storage");
  await editor().getByText("8 compartments").waitFor();
  expect((await page.locator('[role="separator"][data-axis="column"]').count()) === 3, "expected 3 column lines");
  expect((await page.locator('[role="separator"][data-axis="row"]').count()) === 1, "expected 1 row line");
});

// Grab column lines a quarter of the way down, away from where they cross the row line.
const grabPoint = (box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 4 });

await step("drag a column line with the mouse to resize", async () => {
  const line = separator("column", 0);
  const before = await valueNow(line);
  const start = grabPoint(await line.boundingBox());
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 120, start.y, { steps: 8 });
  await page.getByText(/\d+% · \d+%/).waitFor(); // live size readout while dragging
  await page.screenshot({ path: `${SHOTS}dragging.png` });
  await page.mouse.up();
  const after = await valueNow(line);
  expect(after > before + 5, `column line did not move (before ${before}, after ${after})`);
});

await step("a line cannot squeeze a column below the minimum", async () => {
  const line = separator("column", 0);
  const start = grabPoint(await line.boundingBox());
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 2000, start.y, { steps: 5 });
  await page.mouse.up();
  const text = await line.getAttribute("aria-valuetext");
  expect(/ and 5%$/.test(text), `expected neighbour clamped to 5%, got "${text}"`);
});

await step("move a row line with the keyboard", async () => {
  const line = separator("row", 0);
  const before = await valueNow(line);
  await line.focus();
  await page.keyboard.press("Shift+ArrowDown");
  expect((await valueNow(line)) === before + 10, "row line did not move 10% with Shift+ArrowDown");
});

// "Compartment A1" must not also match "Compartment A10": the name has to end there or be followed by ":" or ",".
const compartment = (scope, name) => scope.getByRole("button", { name: new RegExp(`^Compartment ${name}(?=$|[:,])`) });
const cellIsIgnored = async (name) => /, Ignored$/.test(await compartment(editor(), name).getAttribute("aria-label"));

await step("name a compartment", async () => {
  await compartment(editor(), "B3").click();
  await editor().getByLabel("Name", { exact: true }).fill("Milk");
  await compartment(editor(), "B3: Milk").waitFor();
});

await step("every compartment shows its live empty/filled state", async () => {
  const labels = await editor().getByRole("button", { name: /^Compartment / }).evaluateAll((els) => els.map((el) => el.getAttribute("aria-label")));
  expect(labels.length === 8, `expected 8 compartments, got ${labels.length}`);
  expect(labels.every((l) => /, (Filled|Empty)$/.test(l)), `missing live state: ${labels.join(" | ")}`);
});

await step("ignore a single compartment's empty/filled signal", async () => {
  await compartment(editor(), "A1").click();
  await editor().getByRole("switch", { name: "Track empty / filled for A1" }).click({ force: true });
  expect(await cellIsIgnored("A1"), "A1 not shown as Ignored");
  expect(!(await cellIsIgnored("A2")), "A2 should still be tracked");
  await editor().getByText("8 compartments, 7 tracked").waitFor();
  await editor().getByText("Ignored: no status and no alerts for this compartment.").waitFor();
});

await step("shelf details: capacity 0 is reported, not silently changed", async () => {
  await editor().getByRole("textbox", { name: "Capacity" }).fill("0");
  await editor().getByRole("button", { name: "Save shelf" }).click();
  await editor().getByText("Capacity must be at least 1").waitFor();
  await editor().getByRole("textbox", { name: "Capacity" }).fill("24");
  await editor().getByLabel("What's stored").fill("Yoghurt");
  await editor().getByLabel("Notes").fill("Check dates on Mondays");
});

await step("switching boxes is blocked while there are unsaved changes", async () => {
  await editor().getByText("You have unsaved changes.").waitFor();
  await editor().getByText("Save or discard to switch boxes.").waitFor();
});

await step("save the shelf", async () => {
  await page.screenshot({ path: `${SHOTS}shelf-builder.png`, fullPage: true });
  await editor().getByRole("button", { name: "Save shelf" }).click();
  await page.getByText("Shelf saved").waitFor();
  await editor().getByText("All changes saved.").waitFor();
  await page.getByText(/^Top shelf: (Filled|\d+ empty|No data)$/).first().waitFor();
});

await step("discard throws away unsaved edits", async () => {
  await editor().getByRole("textbox", { name: "Columns" }).fill("6");
  await editor().getByLabel("Shelf name").click(); // commit the number field
  await editor().getByText("12 compartments", { exact: false }).waitFor();
  await editor().getByRole("button", { name: "Discard" }).click();
  await editor().getByText("8 compartments, 7 tracked").waitFor();
});

await step("layout, sizes, names and ignored compartments persist across a reload", async () => {
  await page.goto(`${BASE_URL}/shelves`);
  await chooseBox("Food Storage");
  await compartment(editor(), "B3: Milk").waitFor();
  expect(await cellIsIgnored("A1"), "A1 should still be ignored after reload");
  const column = await valueNow(separator("column", 0));
  expect(column > 30, `column size not kept (line at ${column}%)`);
  await expectValue(editor().getByLabel("Notes"), "Check dates on Mondays");
});

await step("partly tracked shelf still shows a status on the overview", async () => {
  await page.goto(BASE_URL);
  const card = page.getByRole("link").filter({ hasText: "Food Storage" });
  await card.getByText(/^Top shelf: /).waitFor();
});

await step("Ignore all hides the shelf status; door and temperature still shown", async () => {
  await page.goto(`${BASE_URL}/shelves`);
  await chooseBox("Food Storage");
  await editor().getByRole("button", { name: "Ignore all" }).click();
  await editor().getByText("8 compartments, 0 tracked").waitFor();
  await editor().getByRole("button", { name: "Save shelf" }).click();
  await editor().getByText("All changes saved.").waitFor();
  await editor().getByText("Top shelf: all compartments ignored").waitFor();
  await page.goto(BASE_URL);
  const card = page.getByRole("link").filter({ hasText: "Food Storage" });
  await card.waitFor();
  expect((await card.getByText(/Top shelf:/).count()) === 0, "ignored shelf still shows a status");
  await card.getByText(/Door (open|closed)/).waitFor();
  await card.getByText(/Normal|Too warm|Too cold/).waitFor();
});

await step("Track all brings every compartment back", async () => {
  await page.goto(`${BASE_URL}/shelves`);
  await chooseBox("Food Storage");
  await editor().getByRole("button", { name: "Track all" }).click();
  await editor().getByText("8 compartments, 8 tracked").waitFor();
  await editor().getByRole("button", { name: "Save shelf" }).click();
  await editor().getByText("All changes saved.").waitFor();
});

await step("overview shows fleet statistics and active alerts", async () => {
  await page.goto(BASE_URL);
  const stat = (label) => page.locator("section").filter({ has: page.getByRole("heading", { name: label, exact: true }) });
  await stat("Boxes").getByText("2", { exact: true }).waitFor();
  await stat("Online").getByText("2", { exact: true }).waitFor();
  await stat("Offline").getByText("0", { exact: true }).waitFor();
  await stat("Average temp.").getByText(/°C$/).waitFor();
  await page.getByRole("heading", { name: "Active alerts" }).waitFor();
  await page.screenshot({ path: `${SHOTS}overview-stats.png`, fullPage: true });
});

await step("alerts page lists active alerts and an event history table", async () => {
  await page.goto(`${BASE_URL}/alerts`);
  await page.getByRole("heading", { name: /^Active now \(\d+\)$/ }).waitFor();
  const table = page.getByRole("grid", { name: "Event history" });
  await table.waitFor();
  const rows = await table.getByRole("row").count();
  expect(rows > 1, "event history has no rows for the last 24 hours");
  await page.getByText(/^\d+ events?\./).waitFor();
  const gapRows = await table.getByText(/^No data for/).count();
  expect(gapRows === 0, `${gapRows} false "no data" events from evenly spaced demo readings`);
  await page.screenshot({ path: `${SHOTS}alerts.png`, fullPage: true });
});

await step("event history follows the time range and box filter", async () => {
  const countText = async () => (await page.getByText(/^\d+ events?\./).textContent()).match(/^\d+/)[0];
  const day = Number(await countText());
  await page.getByRole("radio", { name: "7 days" }).click().catch(() => page.getByText("7 days", { exact: true }).click());
  await page.waitForFunction((previous) => {
    const el = [...document.querySelectorAll("p")].find((p) => /^\d+ events?\./.test(p.textContent ?? ""));
    return el && Number(el.textContent.match(/^\d+/)[0]) !== previous;
  }, day);
  await page.getByRole("button", { name: /All boxes/ }).click();
  await page.getByRole("option", { name: "Food Storage" }).click();
  await page.waitForFunction(() => {
    const cells = [...document.querySelectorAll('[role="grid"] [role="row"] [role="gridcell"]:nth-child(2)')];
    return cells.length > 0 && cells.every((cell) => cell.textContent === "Food Storage");
  });
});

await step("devices page lists both devices with connection status", async () => {
  await page.goto(`${BASE_URL}/devices`);
  const table = page.getByRole("grid", { name: "Devices" });
  await table.getByText("FRIDGE-A1B2").waitFor();
  await table.getByText("FRIDGE-C3D4").waitFor();
  expect((await table.getByText("Online").count()) === 2, "expected both devices online");
  await page.screenshot({ path: `${SHOTS}devices.png`, fullPage: true });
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
  await compartment(page, "B3: Milk").waitFor(); // shelf layout with live states
  expect(/, (Filled|Empty)$/.test(await compartment(page, "B3: Milk").getAttribute("aria-label")), "box page layout lacks live state");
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

await step("settings: switching to °F changes temperatures everywhere", async () => {
  await page.goto(`${BASE_URL}/settings`);
  await page.getByRole("radio", { name: "Fahrenheit (°F)" }).click();
  await page.getByText("Settings saved").first().waitFor();
  await page.goto(BASE_URL);
  await page.getByRole("link").filter({ hasText: "Medicine Fridge" }).getByText(/°F$/).first().waitFor();
  await page.goto(`${BASE_URL}/boxes/FRIDGE-A1B2`);
  await page.getByText(/^Range 35\.6°F to 46\.4°F$/).waitFor();
  await page.getByRole("button", { name: "Edit box" }).click();
  await expectValue(dialog().getByRole("textbox", { name: "Minimum (°F)" }), "35.6");
  await dialog().getByRole("button", { name: "Cancel" }).click();
});

await step("settings: the unit survives a reload", async () => {
  await page.reload();
  await page.getByText(/^Range 35\.6°F to 46\.4°F$/).waitFor();
});

await step("settings: hiding door alerts removes door events from the history", async () => {
  await page.goto(`${BASE_URL}/settings`);
  await page.getByRole("switch", { name: "Show door alerts" }).click({ force: true });
  await page.getByText("Settings saved").first().waitFor();
  await page.goto(`${BASE_URL}/alerts`);
  const table = page.getByRole("grid", { name: "Event history" });
  await table.waitFor();
  expect((await table.getByText(/^Door (opened|closed)$/).count()) === 0, "door events still listed");
  // Restore defaults for later runs in the same browser profile.
  await page.goto(`${BASE_URL}/settings`);
  await page.getByRole("switch", { name: "Show door alerts" }).click({ force: true });
  await page.getByRole("radio", { name: "Celsius (°C)" }).click();
  await page.screenshot({ path: `${SHOTS}settings.png`, fullPage: true });
});

await step("phone: the menu button opens navigation", async () => {
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
  phone.on("pageerror", (error) => consoleErrors.push(error.message));
  await phone.goto(BASE_URL);
  await phone.getByRole("button", { name: "Open menu" }).click();
  await phone.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "Shelf Builder" }).click();
  await phone.waitForURL("**/shelves");
  await phone.getByRole("heading", { name: "Shelf Builder" }).waitFor();
  await phone.screenshot({ path: `${SHOTS}phone.png`, fullPage: true });
  await phone.close();
});

await step("no console errors", async () => {
  expect(consoleErrors.length === 0, consoleErrors.slice(0, 3).join(" | "));
});

// After the console check: this step requests a missing page on purpose (the 404 is logged).
await step("unknown pages show a not-found page", async () => {
  await page.goto(`${BASE_URL}/does-not-exist`);
  await page.getByText("Page not found").first().waitFor();
});

await browser.close();
console.log(failures.length ? `\n${failures.length} step(s) failed` : "\nall steps passed");
process.exit(failures.length ? 1 : 0);
