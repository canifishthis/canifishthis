#!/usr/bin/env node
// T1424 part 2 — THE ZOOM WHERE SPOT PINS APPEAR: the web app's own pictures for the proposal (zoom-proposal.md).
// Nothing in the app changes. Headless Chrome on the running web app (`scripts/app-dev.sh`, MapLibre), phone size.
//
//   APP_URL=http://localhost:39518 node tickets/T1424-files/zoom-shots.mjs <outDir>
//
// The pictures go to <outDir>; the record of every mark (the counts in zoom-proposal.md) is written straight to
// zoom-marks.json beside this file (and a copy to <outDir>/marks.json).
// The app was started for these pictures with (free ports; the store-shots flag draws the phone's Spots tab on the web):
//   TILE_PORT=39517 APP_DEV_WEB_PORT=39518 EXPO_PUBLIC_DATA_BASE=http://localhost:39517 EXPO_PUBLIC_STORE_SHOTS=1 \
//   RELEASE_ROOT=<main checkout>/data/release APP_DEV_WEB_CMD="pnpm -C app/apps/mobile exec expo start --web --port 39518" \
//   bash scripts/app-dev.sh
//
// What it does:
//  1. Seeds 21 spots the way the repo's own shot tools do (localStorage `canifishthis.spots.v2`, as tools/play-shots.mjs):
//     four pools within 2 km on the Vedder, more round Chilliwack, a Hope pair, lone spots round Kamloops and on the
//     Cowichan, and three on Kootenay Lake (two on its Main Body, one on its West Arm). "Bridge pool" has a parking point.
//  2. Opens Spots, then "Bridge pool", then "Show on map": the app's one Show path, so Bridge pool is the SELECTED spot.
//  3. For each zoom in ZOOMS the camera jumps to CENTERS[zoom]; the REAL picture is taken (today's marks), and the marks
//     the app placed are recorded. "In view" counts the whole map (390 x 787 css px), not the cut the sheet shows.
//  4. MOCKUP pictures at the far zooms (MOCK_ZOOMS), same camera: the app's own spot layer is handed other marks (the
//     same face images and count text the app draws, `spot-marks.ts`): none; only the selected spot; or one count box
//     per area, computed here (AREA_PX). No app code is changed; the layer's data is replaced in the page only.
//  5. A water's own map: Kootenay Lake — Main Body (`/?regs=wbk:-20&view=map`), at the zoom the app frames it. The real
//     picture, its size and zoom (recorded as `waterMap`, read by zoom-water-fit.py), and a MOCKUP with only that
//     water's own spots (the shared rule: on a water's own map, its spots always show).
// The camera is reached through a test hook made here: the map object the spot layer registers itself under (useSpots'
// `placed` WeakMap) is caught as it is set. Nothing else in the page is touched.
import fs from 'node:fs'; import path from 'node:path';
import { open } from '../../app/tools/regs-web/cdp.mjs';

const APP = process.env.APP_URL || 'http://localhost:39518';
const OUT = path.resolve(process.argv[2] || 'zoom-shots-out');
fs.mkdirSync(OUT, { recursive: true });
const HERE = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.resolve(HERE, '../../app');
const rd = (f, re) => re.exec(fs.readFileSync(path.join(ROOT, f), 'utf8'))?.[1];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** One count box per area further out (option B): spots closer than this on screen are one count, px. */
const AREA_PX = 64;
const ZOOMS = [4, 6, 8, 9, 10, 12];
const MOCK_ZOOMS = [4, 6, 8];
/** Where the camera looks at each zoom (lon, lat): zoom 4 (MIN_ZOOM, fully zoomed out) on southern B.C.; zoom 6 on
 *  south-west B.C.; zoom 8 and 9 on the Vedder and Chilliwack; zoom 12 on the four Vedder pools. */
const CENTERS = { 4: [-121.0, 50.3], 6: [-121.8, 49.55], 8: [-121.95, 49.12], 9: [-121.95, 49.1], 10: [-121.95, 49.1], 12: [-121.966, 49.097] };
const W = 390, H = 844, DPR = 2;
const WATER = { item: 'wbk:-20', name: 'Kootenay Lake — Main Body' };

const visit = Date.parse('2026-11-28T08:30:00-07:00');
const S = (id, title, item, waterName, lat, lon, extra = {}) => ({ id, createdAt: visit, updatedAt: visit, lat, lon, item,
  waterName, title, about: '', folder: null, ...extra,
  visits: [{ id, createdAt: visit, visitedAt: visit, rating: null, clarity: null, notes: '', photos: [], reading: null,
             weather: null, trace: null, panel: null }] });
/** Real places; the names are an angler's own; the items are the release's (core `item`). */
const SPOTS = [
  S('t1424-01', 'Bridge pool', 'gnis:3062', 'Vedder River', 49.0985, -121.9585, { parking: { lat: 49.0996, lon: -121.9548 } }),
  S('t1424-16', 'Tail-out', 'gnis:3062', 'Vedder River', 49.0978, -121.9720),
  S('t1424-17', 'Rock wall', 'gnis:3062', 'Vedder River', 49.0980, -121.9840),
  S('t1424-18', 'Big bend', 'gnis:3062', 'Vedder River', 49.0930, -121.9450),
  S('t1424-02', 'Vedder canal', 'gnis:3062', 'Vedder River', 49.0935, -122.0600),
  S('t1424-03', 'Allison pool', 'gnis:8634', 'Chilliwack River', 49.0870, -121.9120),
  S('t1424-04', 'Tamihi', 'gnis:8634', 'Chilliwack River', 49.0725, -121.8260),
  S('t1424-05', 'North beach', 'wbk:329083342', 'Cultus Lake', 49.0700, -121.9850),
  S('t1424-06', 'Outlet', 'wbk:329083341', 'Chilliwack Lake', 49.0700, -121.4300),
  S('t1424-07', 'Harrison Bay', 'gnis:15333', 'Harrison River', 49.2420, -121.9480),
  S('t1424-08', 'Ruskin', 'gnis:14589', 'Stave River', 49.1900, -122.4100),
  S('t1424-09', '224th St', 'gnis:9630', 'Alouette River', 49.2350, -122.5800),
  S('t1424-10', 'Dock', 'wbk:329154753', 'Kawkawa Lake', 49.3830, -121.4100),
  S('t1424-11', 'Othello', 'gnis:19983', 'Coquihalla River', 49.3800, -121.4400),
  S('t1424-12', 'Spences Bridge', 'gnis:39492', 'Thompson River', 50.4170, -121.3500),
  S('t1424-13', 'East end', 'wbk:329563840', 'Tunkwa Lake', 50.6200, -120.8700),
  S('t1424-14', 'Boat launch', 'wbk:329176280', 'Lac Le Jeune', 50.4800, -120.4800),
  S('t1424-15', 'Skutz Falls', 'gnis:12227', 'Cowichan River', 48.7900, -123.9300),
  S('t1424-19', 'Kaslo bay', 'wbk:-20', 'Kootenay Lake', 49.9100, -116.9050),
  S('t1424-20', 'Riondel', 'wbk:-20', 'Kootenay Lake', 49.7600, -116.8600),
  S('t1424-21', 'Balfour', 'wbk:-21', 'Kootenay Lake, West Arm', 49.6220, -116.9750),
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
const jump = (b, z) => b.evaluate(`void globalThis.__t1424.map.jumpTo({ center: ${JSON.stringify(CENTERS[z])}, zoom: ${z} })`);
const setMarks = (b, features) => b.evaluate(`void globalThis.__t1424.map.getSource('t316-spots').setData(${JSON.stringify({ type: 'FeatureCollection', features })})`);
/** Where each seeded spot is on the screen now (css px), and whether the map holds it. */
const project = (b) => b.evaluate(`(() => { const m = globalThis.__t1424.map, c = m.getContainer().getBoundingClientRect();
  return ${JSON.stringify(SPOTS.map((s) => ({ id: s.id, item: s.item, lat: s.lat, lon: s.lon })))}.map((s) => { const p = m.project([s.lon, s.lat]);
    return { ...s, x: Math.round(p.x), y: Math.round(p.y), inView: p.x >= 0 && p.y >= 0 && p.x <= c.width && p.y <= c.height }; }); })()`);
const img = (face, s) => `t316-spot-${face}${s ? 's' : ''}-15181C-FFFFFF`;   // color.ui.spot / spot-ground, light (themes/light.json)
const feat = (lon, lat, props) => ({ type: 'Feature', properties: { i: 0, key: 'mock', text: '', small: 1, label: '', ...props }, geometry: { type: 'Point', coordinates: [lon, lat] } });

const b = await open(APP, { width: W, height: H, dpr: DPR, mobile: true, init: INIT });
try {
  await until(b, `!!document.querySelector('[data-testid=map-day]')`);
  await sleep(2500);
  await click(b, find('Spots', '[role=tab]'));
  await until(b, `!!document.querySelector('[data-testid=spots-screen]')`);
  await click(b, find('Bridge pool', '[role=button]'));
  await click(b, find('Show on map', '[role=button],[aria-label]'));
  await until(b, `!!globalThis.__t1424 && globalThis.__t1424.placed.marks.some((m) => m.selected)`);
  await idle(b);
  // the zoom "Show on map" framed the selected spot at (its fly box, mapRail SPOT_FLY_KM, capped by FIT_MAX_ZOOM)
  const afterShow = await b.evaluate(`Math.round(globalThis.__t1424.map.getZoom() * 100) / 100`);
  const sel = SPOTS.find((s) => s.id === SELECTED);
  const record = { selected: SELECTED, afterShow, centers: CENTERS, areaPx: AREA_PX, viewport: { width: W, height: H, dpr: DPR }, zooms: {} };
  for (const z of ZOOMS) {
    await jump(b, z);
    await until(b, `globalThis.__t1424.placed.zoom === ${z}`, 20000);
    await shot(b, `real-z${z}`);
    const placed = await b.evaluate(`(() => { const t = globalThis.__t1424, m = t.map, c = m.getContainer().getBoundingClientRect();
      const inView = (p) => p.x >= 0 && p.y >= 0 && p.x <= c.width && p.y <= c.height;
      return { zoom: m.getZoom(), map: { width: c.width, height: c.height },
        marks: t.placed.marks.map((k) => ({ key: k.key, count: k.count, selected: k.selected, label: k.label, parking: !!k.parking, inView: inView(m.project([k.lon, k.lat])) })) }; })()`);
    record.zooms[z] = { ...placed, spots: await project(b) };
  }
  // THE MOCKUPS, after every real picture (once the layer holds other marks, the app rewrites it only when its own marks
  // change, so a real picture after a mockup could show the mockup)
  const selFeat = feat(sel.lon, sel.lat, { img: img(12, true), sel: 1, ext: 20 });
  for (const z of MOCK_ZOOMS) {
    await jump(b, z);
    await idle(b);
    await setMarks(b, []); await shot(b, `none-z${z}`);
    await setMarks(b, [selFeat]); await shot(b, `sel-z${z}`);
    // one count box per area: greedy in id order from each group's first member (as spotMarkers groups), AREA_PX apart;
    // a lone spot is a "1"; the box that holds the selected spot is ringed, as a selected group is today (18 + 2 x 4)
    const groups = [];
    for (const s of record.zooms[z].spots) { const g = groups.find((x) => Math.hypot(x.ax - s.x, x.ay - s.y) < AREA_PX); if (g) g.m.push(s); else groups.push({ ax: s.x, ay: s.y, m: [s] }); }
    const areas = groups.map((g) => ({ n: g.m.length, sel: g.m.some((s) => s.id === SELECTED), inView: g.m.some((s) => s.inView),
      lat: g.m.reduce((a, s) => a + s.lat, 0) / g.m.length, lon: g.m.reduce((a, s) => a + s.lon, 0) / g.m.length }));
    record.zooms[z].areas = areas.map(({ n, sel: s, inView }) => ({ n, selected: s, inView }));
    await setMarks(b, areas.map((a) => feat(a.lon, a.lat, { img: img(18, a.sel), sel: a.sel ? 1 : 0, ext: a.sel ? 26 : 18, text: String(a.n) })));
    await shot(b, `area-z${z}`);
  }
  // A WATER'S OWN MAP: the app's own framing of the water (its first part), then only its own spots
  await b.send('Page.navigate', { url: `${APP}/?regs=${encodeURIComponent(WATER.item)}&view=map` });
  await sleep(3000);
  await until(b, `!!globalThis.__t1424 && globalThis.__t1424.map.loaded()`);
  await sleep(4000); await idle(b);
  await shot(b, 'water-real');
  const wm = await b.evaluate(`(() => { const m = globalThis.__t1424.map, c = m.getContainer().getBoundingClientRect();
    return { item: ${JSON.stringify(WATER.item)}, name: ${JSON.stringify(WATER.name)}, zoom: Math.round(m.getZoom() * 100) / 100, width: Math.round(c.width), height: Math.round(c.height), top: Math.round(c.top),
      marks: globalThis.__t1424.placed.marks.map((k) => ({ key: k.key, count: k.count, inView: (() => { const p = m.project([k.lon, k.lat]); return p.x >= 0 && p.y >= 0 && p.x <= c.width && p.y <= c.height; })() })) }; })()`);
  record.waterMap = { ...wm, spots: (await project(b)).filter((s) => s.inView) };
  await setMarks(b, SPOTS.filter((s) => s.item === WATER.item).map((s) => feat(s.lon, s.lat, { img: img(12, false), sel: 0, ext: 12 })));
  await shot(b, 'water-own');

  const json = JSON.stringify(record, null, 1) + '\n';
  fs.writeFileSync(path.join(OUT, 'marks.json'), json);
  fs.writeFileSync(path.join(HERE, 'zoom-marks.json'), json);
  if (b.errors.length) console.log('page errors:', b.errors.slice(0, 5).join('\n'));
  console.log('zoom-shots: done ->', OUT, '+ zoom-marks.json');
} finally { await b.close(); }
