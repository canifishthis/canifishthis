/**
 * (T1324, SCRATCH, NEVER SHIPPED) THE TILE-SIZE LOOK PROPOSAL, WEB SIDE: the app's own style (`runtimeStyle`, labels
 * included) drawn by MapLibre GL JS over PMTiles in headless Chrome, once per variant (`look-variant.ts`) at each spot.
 *
 *   node tools/look-shots.mjs --stage DIR --release DIR --out DIR [--variants today,a,b,c,c8,d] [--spots file.json]
 *        [--theme light] [--size 640x480] [--chrome PATH]
 *
 * One PNG per variant and spot: OUT/<spot>-<variant>.png. The regulation colouring is not drawn (it needs the release's
 * data): every variant draws the same plain style, so the pictures differ only by the tiles. Modelled on basemap-shots.mjs.
 */
import { createServer } from "node:http";
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { makeRunner } from "./seo/runner.mjs";

const APP = fileURLToPath(new URL("..", import.meta.url));
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };

function chromePath() {
  const c = [arg("chrome"), process.env.CHROME, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell`];
  const p = c.find((x) => x && existsSync(x));
  if (!p) throw new Error("no Chrome");
  return p;
}

function sendFile(req, res, path, type) {
  const size = statSync(path).size;
  const m = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? "");
  const h = { "Content-Type": type, "Accept-Ranges": "bytes", "Access-Control-Allow-Origin": "*" };
  if (!m) { res.writeHead(200, { ...h, "Content-Length": size }); createReadStream(path).pipe(res); return; }
  const start = Number(m[1]); const end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  res.writeHead(206, { ...h, "Content-Length": end - start + 1, "Content-Range": `bytes ${start}-${end}/${size}` });
  createReadStream(path, { start, end }).pipe(res);
}

const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0}</style><script src="/pmtiles.js"></script></head><body>
<div id="m"></div>
<script type="module">
import * as maplibregl from "/maplibre-gl.mjs";
(async () => {
  const cfg = await (await fetch("/config.json")).json();
  maplibregl.addProtocol("pmtiles", new pmtiles.Protocol().tile);
  const post = (path, body) => fetch(path, {method: "POST", body: JSON.stringify(body)});
  const el = document.getElementById("m");
  el.style.width = cfg.w + "px"; el.style.height = cfg.h + "px";
  const idle = (m) => new Promise((r) => { const go = () => setTimeout(r, 300); if (m.loaded() && m.areTilesLoaded()) go(); else m.once("idle", go); });
  try {
    for (const v of cfg.variants) {
      const m = new maplibregl.Map({container: "m", interactive: false, fadeDuration: 0, attributionControl: false,
        canvasContextAttributes: {preserveDrawingBuffer: true}, pixelRatio: 1, style: cfg.styles[v], center: [0, 0], zoom: 1});
      m.on("error", (e) => post("/log", {v, err: String(e.error && e.error.message || e)}));
      await new Promise((r) => m.once("load", r));
      for (const s of cfg.spots) {
        m.jumpTo({center: [s.lon, s.lat], zoom: s.zoom});
        await new Promise((r) => setTimeout(r, 400));
        await idle(m); await idle(m);
        await post("/shot", {v, spot: s.id, png: m.getCanvas().toDataURL("image/png")});
      }
      m.remove();
    }
    await post("/done", {});
  } catch (e) { await post("/done", {error: String(e && e.stack || e)}); }
})();
</script></body></html>`;

async function main() {
  const stage = resolve(arg("stage")); const release = resolve(arg("release")); const out = resolve(arg("out"));
  const variants = arg("variants", "today,a,b,c,c8,d").split(",");
  const spots = JSON.parse(readFileSync(resolve(arg("spots")), "utf8"));
  const [w, h] = arg("size", "640x480").split("x").map(Number);
  const theme = arg("theme", "light");
  mkdirSync(out, { recursive: true });
  const files = {
    "/maplibre-gl.mjs": [join(APP, "node_modules/maplibre-gl/dist/maplibre-gl.mjs"), "text/javascript"],
    "/maplibre-gl-shared.mjs": [join(APP, "node_modules/maplibre-gl/dist/maplibre-gl-shared.mjs"), "text/javascript"],
    "/maplibre-gl-worker.mjs": [join(APP, "node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs"), "text/javascript"],
    "/pmtiles.js": [join(APP, "node_modules/pmtiles/dist/pmtiles.js"), "text/javascript"] };
  let finish; const done = new Promise((r) => { finish = r; });
  const cfg = { variants, spots, w, h, styles: {} };
  const server = createServer((req, res) => {
    if (req.method === "POST") {
      let body = ""; req.on("data", (c) => { body += c; });
      req.on("end", () => {
        const j = JSON.parse(body); res.end("ok");
        if (req.url === "/shot") { writeFileSync(join(out, `${j.spot}-${j.v}.png`), Buffer.from(j.png.split(",")[1], "base64")); console.log("  shot", j.spot, j.v); }
        else if (req.url === "/log") console.log("  page:", j.v, j.err);
        else finish(j);
      });
      return;
    }
    const path = req.url.split("?")[0];
    if (path === "/") { res.writeHead(200, { "Content-Type": "text/html" }); res.end(PAGE); return; }
    if (path === "/config.json") { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(cfg)); return; }
    let f = files[path];
    if (!f && path.startsWith("/stage/")) f = [join(stage, decodeURIComponent(path.slice(7))), "application/octet-stream"];
    if (!f && path.startsWith("/release/") && !path.includes("..")) f = [join(release, decodeURIComponent(path.slice(9))), path.endsWith(".json") ? "application/json" : path.endsWith(".png") ? "image/png" : path.endsWith(".geojson") ? "application/json" : "application/x-protobuf"];
    if (!f || !existsSync(f[0]) || !statSync(f[0]).isFile()) { res.writeHead(404); res.end(); return; }
    sendFile(req, res, ...f);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const runner = await makeRunner();
  const { runtimeStyle } = await runner.run(join(APP, "packages/map/src/runtime-style.ts"));
  const { PMTILES } = await runner.run(join(APP, "packages/map/src/tile-access.ts"));
  const lv = await runner.run(join(APP, "packages/map/src/look-variant.ts"));
  for (const v of variants) {
    const lk = lv.lookVariantFor(v, `${origin}/stage/`);
    lv.setLookVariant(lk);
    const AT = { atlas: lk.atlas, basemap: lk.basemap, outside: `${origin}/release/bc_outside.geojson`,
      assets: `${origin}/release/map-assets-1/`, gauges: '{"type":"FeatureCollection","features":[]}' };
    cfg.styles[v] = JSON.parse(JSON.stringify(runtimeStyle(AT, theme, {}, PMTILES)));
  }
  await runner.close();
  const profile = mkdtempSync(join(tmpdir(), "look-shots-"));
  const chrome = spawn(chromePath(), ["--headless=new", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
    "--no-first-run", `--user-data-dir=${profile}`, "--window-size=1100,700", `${origin}/`], { stdio: "ignore" });
  const timer = setTimeout(() => finish({ error: "timed out" }), Number(arg("timeout", 3000)) * 1000);
  const end = await done; clearTimeout(timer);
  const exited = new Promise((r) => chrome.once("exit", r));
  chrome.kill("SIGTERM");
  await Promise.race([exited, new Promise((r) => setTimeout(r, 5000))]);
  server.close();
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* helpers may hold it */ }
  if (end.error) { console.error(end.error); process.exit(2); }
  console.log(`done: ${out}`);
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(2); });
