#!/usr/bin/env node
// T1424 part 2 — THE ZOOM WHERE SPOT PINS APPEAR: the web app's own pictures for the proposal (zoom-proposal.md).
// Nothing in the app changes. Headless Chrome on the running web app (`scripts/app-dev.sh`, MapLibre), phone size.
//
//   APP_URL=http://localhost:39518 node tickets/T1424-files/zoom-shots.mjs <outDir>
//
// The app was started for these pictures with (free ports; the store-shots flag draws the phone's Spots tab on the web):
//   TILE_PORT=39517 APP_DEV_WEB_PORT=39518 EXPO_PUBLIC_DATA_BASE=http://localhost:39517 EXPO_PUBLIC_STORE_SHOTS=1 \
//   RELEASE_ROOT=<main checkout>/data/release APP_DEV_WEB_CMD="pnpm -C app/apps/mobile exec expo start --web --port 39518" \
//   bash scripts/app-dev.sh
//
// What it does:
//  1. Seeds 15 spots the way the repo's own shot tools do (localStorage `canifishthis.spots.v2`, as tools/play-shots.mjs):
//     a Lower Mainland group, a Hope pair, lone spots on the Island and round Kamloops. "Bridge pool" has a parking point.
//  2. Opens Spots, then "Bridge pool", then "Show on map": the app's one Show path, so Bridge pool is the SELECTED spot.
//  3. For each zoom (6, 8, 9, 10, 12) at Bridge pool: the camera jumps there; the REAL picture is taken (today's marks), and
//     the marks the app placed are written to marks.json (the counts in the proposal come from there).
//  4. MOCKUP pictures, same camera: the app's own spot layer is handed other marks (the same face images and count text
//     the app draws, `spot-marks.ts`): none; only the selected spot; or one count per area (see AREA_PX) plus the
//     selected spot. No app code is changed; the layer's data is replaced in the page for the picture only.
// The camera is reached through a test hook made here: the map object the spot layer registers itself under (useSpots'
// `placed` WeakMap) is caught as it is set. Nothing else in the page is touched.
import fs from 'node:fs'; import path from 'node:path';
import { open } from '../../app/tools/regs-web/cdp.mjs';

const APP = process.env.APP_URL || 'http://localhost:39518';
const OUT = path.resolve(process.argv[2] || 'zoom-shots-out');
fs.mkdirSync(OUT, { recursive: true });
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../app');
const rd = (f, re) => re.exec(fs.readFileSync(path.join(ROOT, f), 'utf8'))?.[1];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** One count box per area further out (option B): spots closer than this on screen are one count, px. */
export const AREA_PX = 64;
export const ZOOMS = [6, 8, 9, 10, 12];
/** Where the camera looks at each zoom: the province from north of the border (so B.C., not the U.S. mask, fills the
 *  phone), the valley round Chilliwack, and close on the selected spot, Bridge pool. */
export const CENTERS = { 6: [-121.9, 50.05], 8: [-121.9, 49.4], 9: [-121.95, 49.17], 10: [-121.95, 49.12], 12: [-121.9585, 49.0985] };
const W = 390, H = 844, DPR = 2;

const visit = Date.parse('2026-11-28T08:30:00-07:00');
const S = (id, title, waterName, lat, lon, extra = {}) => ({ id, createdAt: visit, updatedAt: visit, lat, lon, item: null,
  waterName, title, about: '', folder: null, ...extra,
  visits: [{ id, createdAt: visit, visitedAt: visit, rating: null, clarity: null, notes: '', photos: [], reading: null,
             weather: null, trace: null, panel: null }] });
/** Real places; the names are an angler's own. Lower Mainland group, a Hope pair, lone spots further away. */
export const SPOTS = [
  S('t1424-01', 'Bridge pool', 'Vedder River', 49.0985, -121.9585, { parking: { lat: 49.0996, lon: -121.9548 } }),
  S('t1424-02', 'Vedder canal', 'Vedder River', 49.0935, -122.0600),
  S('t1424-03', 'Allison pool', 'Chilliwack River', 49.0870, -121.9120),
  S('t1424-04', 'Tamihi', 'Chilliwack River', 49.0725, -121.8260),
  S('t1424-05', 'North beach', 'Cultus Lake', 49.0700, -121.9850),
  S('t1424-06', 'Outlet', 'Chilliwack Lake', 49.0700, -121.4300),
  S('t1424-07', 'Harrison Bay', 'Harrison River', 49.2420, -121.9480),
  S('t1424-08', 'Ruskin', 'Stave River', 49.1900, -122.4100),
  S('t1424-09', '224th St', 'Alouette River', 49.2350, -122.5800),
  S('t1424-10', 'Dock', 'Kawkawa Lake', 49.3830, -121.4100),
  S('t1424-11', 'Othello', 'Coquihalla River', 49.3800, -121.4400),
  S('t1424-12', 'Spences Bridge', 'Thompson River', 50.4170, -121.3500),
  S('t1424-13', 'East end', 'Tunkwa Lake', 50.6200, -120.8700),
  S('t1424-14', 'Boat launch', 'Lac Le Jeune', 50.4800, -120.4800),
  S('t1424-15', 'Skutz Falls', 'Cowichan River', 48.7900, -123.9300),
];
const SELECTED = 't1424-01';

const INIT = `try { localStorage.setItem('canifishthis.firstRun.v1', ${JSON.stringify(rd('packages/core/src/menu/legal.ts', /FIRST_RUN_VERSION = "([^"]+)"/))});
  localStorage.setItem('canifishthis.walkthrough.v1', ${JSON.stringify(rd('packages/core/src/help.ts', /WALKTHROUGH_VERSION = "([^"]+)"/))});
  localStorage.setItem('canifishthis.inseasonSeen.v1', '["*"]');
  localStorage.setItem('canifishthis.spots.v2', ${JSON.stringify(JSON.stringify(SPOTS))});
  localStorage.setItem('canifishthis.spots.v2.converted', 'seeded'); } catch {}
  (() => { const set = WeakMap.prototype.set;
    WeakMap.prototype.set = function (k, v) {
      if (v && typeof v === 'object' && 'marks' in v && 'zoom' in v && k && typeof k.getZoom === 'function') globalThis.__t1424 = { map: k, placed: v };
      return set.call(this, k, v); }; })();`;

const until = async (b, expr, ms = 120000) => { for (let t = 0; t < ms; t += 250) { if (await b.evaluate(expr).catch(() => false)) return; await sleep(250); } throw new Error('timed out: ' + expr); };
const find = (label, sel) => `[...document.querySelectorAll(${JSON.stringify(sel)})].find((e) => (e.getAttribute('aria-label') || e.textContent).trim().startsWith(${JSON.stringify(label)}) && e.getBoundingClientRect().width > 0)`;
async function click(b, expr) {
  const at = await b.evaluate(`(() => { const e = ${expr}; if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  if (!at) throw new Error('nothing to press: ' + expr);
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount: 1 });
  await sleep(800);
}
const idle = (b) => b.evaluate(`new Promise((r) => { const m = globalThis.__t1424.map; if (m.loaded() && !m.isMoving()) { m.once('idle', () => r(0)); m.triggerRepaint(); } else m.once('idle', () => r(0)); setTimeout(() => r(0), 20000); })`);
async function shot(b, name) {
  await idle(b); await sleep(700);
  const { data } = await b.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(data, 'base64'));
}

const b = await open(APP, { width: W, height: H, dpr: DPR, mobile: true, init: INIT });
try {
  await until(b, `!!document.querySelector('[data-testid=map-day]')`);
  await sleep(2500);
  await click(b, find('Spots', '[role=tab]'));
  await until(b, `!!document.querySelector('[data-testid=spots-screen]')`);
  await click(b, find('Bridge pool', '[role=button]'));
  await click(b, find('Show on map', '[role=button],[aria-label]'));
  await until(b, `!!globalThis.__t1424 && globalThis.__t1424.placed.marks.some((m) => m.selected)`);
  await sleep(1500);
  const sel = SPOTS.find((s) => s.id === SELECTED);
  await idle(b);
  // the zoom "Show on map" framed the selected spot at (its fly box, mapRail SPOT_FLY_KM, capped by FIT_MAX_ZOOM)
  const afterShow = await b.evaluate(`Math.round(globalThis.__t1424.map.getZoom() * 100) / 100`);
  const record = { selected: SELECTED, afterShow, centers: CENTERS, viewport: { width: W, height: H, dpr: DPR }, zooms: {} };
  for (const z of ZOOMS) {
    await b.evaluate(`void globalThis.__t1424.map.jumpTo({ center: ${JSON.stringify(CENTERS[z])}, zoom: ${z} })`);
    await until(b, `globalThis.__t1424.placed.zoom === ${z}`, 20000);
    await shot(b, `real-z${z}`);
    // what the app placed at this zoom, and where each spot is on the screen (CSS px)
    record.zooms[z] = await b.evaluate(`(() => { const t = globalThis.__t1424, m = t.map, c = m.getContainer().getBoundingClientRect();
      const inView = (p) => p.x >= 0 && p.y >= 0 && p.x <= c.width && p.y <= c.height;
      const marks = t.placed.marks.map((k) => { const p = m.project([k.lon, k.lat]); return { key: k.key, count: k.count, selected: k.selected, label: k.label, parking: !!k.parking, inView: inView(p) }; });
      const spots = ${JSON.stringify(SPOTS.map((s) => ({ id: s.id, lat: s.lat, lon: s.lon })))}.map((s) => { const p = m.project([s.lon, s.lat]); return { ...s, x: p.x, y: p.y, inView: inView(p) }; });
      return { zoom: m.getZoom(), map: { top: c.top, width: c.width, height: c.height }, marks, spots }; })()`);
  }
  // THE MOCKUPS, after every real picture (once the layer holds other marks, the app rewrites it only when its own marks
  // change, so a real picture after a mockup could show the mockup)
  for (const z of ZOOMS) {
    await b.evaluate(`void globalThis.__t1424.map.jumpTo({ center: ${JSON.stringify(CENTERS[z])}, zoom: ${z} })`);
    await idle(b);
    const mock = async (name, features) => {
      await b.evaluate(`void globalThis.__t1424.map.getSource('t316-spots').setData(${JSON.stringify({ type: 'FeatureCollection', features })})`);
      await shot(b, name);
    };
    const img = (face, s) => `t316-spot-${face}${s ? 's' : ''}-15181C-FFFFFF`;   // color.ui.spot / spot-ground, light (themes/light.json)
    const feat = (lon, lat, props) => ({ type: 'Feature', properties: { i: 0, key: 'mock', text: '', small: 1, label: '', ...props }, geometry: { type: 'Point', coordinates: [lon, lat] } });
    const selFeat = feat(sel.lon, sel.lat, { img: img(12, true), sel: 1, ext: 20 });
    await mock(`none-z${z}`, []);
    await mock(`sel-z${z}`, [selFeat]);
    // one count per area: greedy in id order from each group's first member (as spotMarkers groups), AREA_PX apart; every
    // area is a count box, a lone spot a "1"; the area that holds the selected spot is ringed, as a selected group is today (spotFace: 18 + 2 x 4)
    const groups = [];
    for (const s of record.zooms[z].spots) { const g = groups.find((x) => Math.hypot(x.ax - s.x, x.ay - s.y) < AREA_PX); if (g) g.m.push(s); else groups.push({ ax: s.x, ay: s.y, m: [s] }); }
    const areas = groups.map((g) => ({ n: g.m.length, sel: g.m.some((s) => s.id === SELECTED), lat: g.m.reduce((a, s) => a + s.lat, 0) / g.m.length, lon: g.m.reduce((a, s) => a + s.lon, 0) / g.m.length }));
    record.zooms[z].areas = areas.map((a) => a.n);
    await mock(`area-z${z}`, areas.map((a) => feat(a.lon, a.lat, { img: img(18, a.sel), sel: a.sel ? 1 : 0, ext: a.sel ? 26 : 18, text: String(a.n) })));
  }
  fs.writeFileSync(path.join(OUT, 'marks.json'), JSON.stringify(record, null, 1) + '\n');
  if (b.errors.length) console.log('page errors:', b.errors.slice(0, 5).join('\n'));
  console.log('zoom-shots: done ->', OUT);
} finally { await b.close(); }
