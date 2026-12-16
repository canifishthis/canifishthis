/**
 * THE BROWSER PROOF OF T1365 (f80d4555 / f529f965 / ecc016c1): a colour-mode switch that takes a feature-state paint to a
 * constant must not leave MapLibre throwing `this.expression.evaluate is not a function` on the next feature-state write.
 *
 *   node tools/state-paint-proof.mjs [--chrome PATH] [--timeout 120]
 *
 * Headless Chrome (software GL, never a visible window) runs the app's own maplibre-gl over a small GeoJSON source twice:
 * OLD writes the constant straight (`setPaintProperty`, what `layerHandle.setPaint` did), NEW writes it through
 * `keepStateful` (packages/map/src/state-stable.ts, what it does now). Each run switches the paint eight times between a
 * constant and the state expression, with feature-state writes either side, and reports every error MapLibre raised. In the
 * field the paint changes while a tile the worker parsed under the old paint is still on its way; here that window is opened
 * by hand (the layer's paint changes and is recalculated, the tile is not reloaded: what `Style._updatePaintProperty` does
 * minus `_updateLayer`'s reload), because the race itself did not fire in repeated tries. Exit 0 only when OLD
 * reproduces the crash and NEW has none; if OLD does not crash the proof says so (it proved nothing) and exits 3.
 */
import { createServer } from "node:http";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { transformSync } from "esbuild";

const APP = fileURLToPath(new URL("..", import.meta.url));
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const chromePath = () => {
  const p = [arg("chrome"), process.env.CHROME, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome", "/usr/bin/chromium"].find((c) => c && existsSync(c));
  if (!p) throw new Error("no Chrome found: pass --chrome PATH or set CHROME");
  return p;
};
const maplibre = (f) => join(APP, "node_modules/maplibre-gl/dist", f);
const stable = transformSync(readFileSync(join(APP, "packages/map/src/state-stable.ts"), "utf8"), { loader: "ts" }).code;

const PAGE = `<!doctype html><meta charset=utf-8><style>html,body,#m{margin:0;width:800px;height:600px}</style><div id=m></div>
<script type=module>
import * as maplibregl from "/maplibre-gl.mjs";
import { keepStateful } from "/state-stable.mjs";
const variant = new URL(location.href).searchParams.get("v");
const errors = [];
const say = (e) => errors.push(String((e && (e.message || e.error?.message)) || e));
window.addEventListener("error", say); window.addEventListener("unhandledrejection", (e) => say(e.reason));
const STATE = ["case", ["boolean", ["feature-state", "sp"], false], "#cc0000", "#0044cc"];
const FEATURES = 20000;
const lines = (shift) => ({ type: "FeatureCollection", features: Array.from({ length: FEATURES }, (_, i) => ({
  type: "Feature", id: i, properties: { id: i }, geometry: { type: "LineString",
    coordinates: Array.from({ length: 24 }, (_, k) => [-123 + (i % 100) * 0.012 + k * 0.001 + shift, 49 + Math.floor(i / 100) * 0.006 + Math.sin(k / 3) * 0.002]) } })) });
const map = new maplibregl.Map({ container: "m", center: [-122.8, 49.1], zoom: 9, fadeDuration: 0, attributionControl: false,
  style: { version: 8, sources: { g: { type: "geojson", data: lines(0), promoteId: "id" } },
           layers: [{ id: "l", type: "line", source: "g", paint: { "line-color": STATE, "line-width": 4 } }] } });
map.on("error", say);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const idle = () => Promise.race([new Promise((r) => map.once("idle", r)), wait(1500)]);
map.on("load", async () => {
  await idle();
  const layer = map.style.getLayer("l");
  for (let round = 0; round < 8; round++) {
    // the colouring writes its feature-state: tiles built under the state expression take it
    for (let i = 0; i < FEATURES; i += 20) map.setFeatureState({ source: "g", id: i }, { sp: (i + round) % 2 === 0 });
    await wait(200);
    // the mode switch, with the race window opened by hand: the layer's paint changes WITHOUT the tile reload that
    // map.setPaintProperty asks for (in the field a tile the worker parsed under the old paint arrives after it), and the
    // frame recalculates it. OLD writes the constant as the app did; NEW writes it through keepStateful.
    const next = round % 2 ? STATE : "#118833";   // even rounds: the state expression becomes a constant
    const prev = map.getPaintProperty("l", "line-color");
    layer.setPaintProperty("line-color", variant === "new" ? keepStateful(prev, next) : next);
    map.style._updatedPaintProps.l = true; map.style._changed = true; map._update(true);     // what Style._updatePaintProperty does, minus _updateLayer's reload
    for (let k = 0; k < 3; k++) { await new Promise((r) => { map.once("render", r); map.triggerRepaint(); }); await wait(60); }
    // the next feature-state write: MapLibre assigns the layer's current paint value to the tile's state binder
    for (let i = 0; i < FEATURES; i += 20) map.setFeatureState({ source: "g", id: i }, { sp: (i + round) % 3 === 0 });
    await wait(250);
  }
  await wait(500);
  await fetch("/done", { method: "POST", body: JSON.stringify({ variant, errors }) });
});
</script>`;

async function run(variant) {
  const files = { "/maplibre-gl.mjs": [maplibre("maplibre-gl.mjs"), "text/javascript"],
    "/maplibre-gl-shared.mjs": [maplibre("maplibre-gl-shared.mjs"), "text/javascript"],
    "/maplibre-gl-worker.mjs": [maplibre("maplibre-gl-worker.mjs"), "text/javascript"] };
  let finish;
  const done = new Promise((r) => { finish = r; });
  const server = createServer((req, res) => {
    if (req.method === "POST") {
      let b = ""; req.on("data", (c) => { b += c; }); req.on("end", () => { res.end("ok"); finish(JSON.parse(b)); }); return;
    }
    const url = req.url.split("?")[0];
    if (url === "/") { res.writeHead(200, { "Content-Type": "text/html" }); res.end(PAGE); return; }
    if (url === "/state-stable.mjs") { res.writeHead(200, { "Content-Type": "text/javascript" }); res.end(stable); return; }
    const f = files[url];
    if (!f) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "Content-Type": f[1] }); res.end(readFileSync(f[0]));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const profile = mkdtempSync(join(tmpdir(), "state-paint-"));
  const chrome = spawn(chromePath(), ["--headless=new", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist", "--no-first-run", ...(process.env.PROOF_LOG ? ["--enable-logging=stderr", "--v=0"] : []), `--user-data-dir=${profile}`, "--window-size=900,700",
    `http://127.0.0.1:${server.address().port}/?v=${variant}`], { stdio: process.env.PROOF_LOG ? ["ignore", "inherit", "inherit"] : "ignore" });
  const timer = setTimeout(() => finish({ variant, errors: ["timed out"], timedOut: true }), Number(arg("timeout", 120)) * 1000);
  const out = await done;
  clearTimeout(timer);
  const exited = new Promise((r) => chrome.once("exit", r));
  chrome.kill("SIGTERM");
  await Promise.race([exited, new Promise((r) => setTimeout(r, 5000))]);
  server.close();
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome's helpers may still hold it */ }
  return out;
}

const old = await run("old");
const now = await run("new");
const kinds = (r) => [...new Set(r.errors)];
console.log(`OLD (direct setPaintProperty): ${old.errors.length} error(s)`, kinds(old));
console.log(`NEW (keepStateful):            ${now.errors.length} error(s)`, kinds(now));
const reproduced = old.errors.some((e) => /evaluate is not a function|interpolationFactor is not a function/.test(e));
if (!reproduced) { console.error("the OLD write did not reproduce the crash: this proves nothing"); process.exit(3); }
if (now.errors.length) { console.error("the NEW write still raises errors"); process.exit(1); }
console.log("proved: the old write crashes exactly as the reports say; the new one is clean");
