// Reads what the ESP32 writes to the Realtime Database (REST API, no SDK):
//   devices/<id>/latest            the newest reading, polled every 2 s
//   devices/<id>/readings/<time>   history, the last 60 readings every 10 s
// Settings are kept in this browser (localStorage).

const MIN_C = 2;           // the box's range, for the probe outlines and the chart band
const MAX_C = 8;
const OFFLINE_AFTER_S = 120;
const DASHES = ["", "6 3", "2 3", "8 3 2 3", "1 2", "12 4", "4 4", "10 2 2 2"]; // one line style per probe

const $ = (id) => document.getElementById(id);
const form = $("settings");
let config = JSON.parse(localStorage.getItem("sandbox") || "{}");
let latest = null;
let timers = [];

for (const [key, value] of Object.entries(config)) if (form.elements[key]) form.elements[key].value = value;

form.addEventListener("submit", (event) => {
  event.preventDefault();
  config = Object.fromEntries(new FormData(form));
  config.dbUrl = config.dbUrl.trim().replace(/\/+$/, "");
  config.deviceId = config.deviceId.trim().toUpperCase();
  localStorage.setItem("sandbox", JSON.stringify(config));
  start();
});

function url(path, query = {}) {
  const params = new URLSearchParams(query);
  if (config.auth) params.set("auth", config.auth);
  const qs = params.toString();
  return `${config.dbUrl}/devices/${encodeURIComponent(config.deviceId)}/${path}.json${qs ? `?${qs}` : ""}`;
}

async function getJson(target) {
  const response = await fetch(target, { cache: "no-store" });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error || `HTTP ${response.status}`);
  return body;
}

const fmt = (c) => (c === null || c === undefined ? "--" : `${c.toFixed(1)} °C`);

async function pollLatest() {
  try {
    latest = await getJson(url("latest"));
    $("error").textContent = latest ? "" : `No data yet at devices/${config.deviceId}/latest`;
    renderLatest();
  } catch (error) {
    $("error").textContent = `Can't read the database: ${error.message}`;
  }
}

function renderLatest() {
  if (!latest) return;
  $("temperature").textContent = fmt(latest.temperature);
  $("warning").textContent =
    latest.tempWarning === "high" ? "Too warm" : latest.tempWarning === "low" ? "Too cold" : "";
  const when = new Date(latest.timestamp * 1000);
  $("time").textContent = when.toLocaleString();

  // Not connected on the board = field missing = "Not connected" here, never a guessed value.
  const door = latest.doorOpen;
  $("door").textContent = door === undefined ? "Not connected" : door ? "Open" : "Closed";
  $("door").parentElement.classList.toggle("alert", door === true);
  const shelf = latest.shelfFilled;
  $("shelf").textContent = shelf === undefined ? "Not connected" : shelf ? "Filled" : "Empty";
  $("shelf").parentElement.classList.toggle("alert", shelf === false);

  // Per-probe values only exist in older readings that sent "temperatures".
  const probes = latest.temperatures ?? [];
  $("probes-section").hidden = probes.length === 0;
  $("probes").replaceChildren(
    ...probes.map((value, index) => {
      const item = document.createElement("li");
      const out = value !== null && (value < MIN_C || value > MAX_C);
      item.className = out ? "out" : "";
      item.innerHTML = `<p class="label">Probe ${index + 1}${out ? " · out of range" : ""}</p><p class="value">${fmt(value)}</p>`;
      return item;
    }),
  );
  renderAge();
}

function renderAge() {
  if (!latest) return;
  const seconds = Math.max(0, Math.round(Date.now() / 1000 - latest.timestamp));
  $("age").textContent = seconds < 60 ? `${seconds} s ago` : `${Math.round(seconds / 60)} min ago`;
  const online = seconds <= OFFLINE_AFTER_S;
  $("status").textContent = online ? "Online" : "Offline";
  $("status").classList.toggle("online", online);
}

async function pollHistory() {
  try {
    // Keys are unix timestamps, so ordering by key is ordering by time (no index needed).
    const data = await getJson(url("readings", { orderBy: '"$key"', limitToLast: "60" }));
    renderChart(Object.values(data ?? {}).sort((a, b) => a.timestamp - b.timestamp));
  } catch {
    // The latest-reading poll already reports connection problems.
  }
}

function renderChart(readings) {
  const svg = $("chart");
  if (readings.length < 2) {
    svg.replaceChildren();
    $("legend").textContent = "Not enough readings yet.";
    return;
  }
  const series = readings.map((r) => r.temperatures ?? [r.temperature ?? null]);
  const probeCount = Math.max(...series.map((s) => s.length));
  const values = series.flat().filter((v) => v !== null && v !== undefined);
  const lo = Math.min(MIN_C, ...values) - 1;
  const hi = Math.max(MAX_C, ...values) + 1;
  const t0 = readings[0].timestamp;
  const t1 = readings.at(-1).timestamp;
  const x = (t) => ((t - t0) / Math.max(1, t1 - t0)) * 600;
  const y = (v) => 200 - ((v - lo) / (hi - lo)) * 200;
  const ns = "http://www.w3.org/2000/svg";
  const nodes = [];

  for (const limit of [MIN_C, MAX_C]) {
    const line = document.createElementNS(ns, "line");
    Object.entries({ class: "band", x1: 0, x2: 600, y1: y(limit), y2: y(limit) }).forEach(([k, v]) => line.setAttribute(k, v));
    nodes.push(line);
  }
  for (let p = 0; p < probeCount; p++) {
    const points = readings
      .map((r, i) => [r.timestamp, series[i][p]])
      .filter(([, v]) => v !== null && v !== undefined)
      .map(([t, v]) => `${x(t).toFixed(1)},${y(v).toFixed(1)}`);
    const line = document.createElementNS(ns, "polyline");
    line.setAttribute("points", points.join(" "));
    if (DASHES[p % DASHES.length]) line.setAttribute("stroke-dasharray", DASHES[p % DASHES.length]);
    nodes.push(line);
  }
  svg.replaceChildren(...nodes);
  $("legend").textContent =
    `${readings.length} readings, ${new Date(t0 * 1000).toLocaleTimeString()} to ${new Date(t1 * 1000).toLocaleTimeString()}. ` +
    `Range ${lo.toFixed(0)} to ${hi.toFixed(0)} °C, dashed lines at ${MIN_C} and ${MAX_C} °C. ` +
    (probeCount > 1 ? "Probe 1 solid, the others dashed." : "");
}

function start() {
  timers.forEach(clearInterval);
  if (!config.dbUrl || !config.deviceId) return;
  pollLatest();
  pollHistory();
  timers = [setInterval(pollLatest, 2000), setInterval(pollHistory, 10000), setInterval(renderAge, 1000)];
}

start();
