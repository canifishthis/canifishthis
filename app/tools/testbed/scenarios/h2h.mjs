// (T1155 Work 3, exp/T1155-head-to-head) MAPLIBRE AGAINST MAPBOX, the parts the other scenarios do not measure. Engine
// neutral: it reads the pan probe's `[pan]` / `[swap]` / `[drawn]` lines (both engines log them) and, on Mapbox, the tile
// server's `[tiles]` lines. Each part is H2H_PARTS (comma list; default every part this build can run):
//
//   colour     H2H_ROUNDS cold starts; each: the camera link to the whole province (z4) then to a region (z7); from the
//              link to the last feature-state burst acknowledged (`[pan]` sends; the line closes its 1 s window, so ±1 s),
//              sections labelled, tile events, the worst / mean burst round trip, and the `[drawn]` rest → full frame.
//   theme      H2H_ROUNDS × (night on, night off) by `cmd uimode night`: the `[swap]` line's loadMs / paintMs.
//   places     satellite at the ten remote rivers (h2h/places.json) at z12 and z14: one screenshot each, on whatever
//              imagery this build draws (Esri today; Mapbox Satellite on the `h2h` harness build).
//   evict      (harness build) satellite at Chilko (online), then 40 camera moves over BC with satellite OFF (only our
//              tile server's tiles), then airplane mode and a cold start: is Chilko's imagery still drawn?
//   corridor   (harness build) the Dean River's lowest 40 km (h2h/corridor.json) as Mapbox satellite packs, boxes of
//              H2H_SEG_KM along the river ±H2H_BUF_M, for each max zoom in H2H_ZOOMS: time, bytes, tile count, then
//              deleted; the last zoom is kept and checked in airplane mode along the river and beside it.
//
//   node app/tools/testbed/run.mjs --no-r2 h2h
import fs from 'node:fs';
import path from 'node:path';
import { appUp, coldStart, toMap } from './common.mjs';
import { cameraTo } from './perf.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const H2H = path.join(HERE, '..', 'h2h');
const ENGINE = process.env.TESTBED_ENGINE === 'mapbox' ? 'mapbox' : 'maplibre';
const HARNESS = /-h2h\.apk$/.test(path.basename(process.env.TESTBED_APK_FILE ?? ''));  // the file name only: the worktree's own name holds "-h2h"
const PARTS = (process.env.H2H_PARTS ?? (HARNESS ? 'places,evict,corridor' : 'colour,theme,places')).split(',').filter(Boolean);
const ROUNDS = Number(process.env.H2H_ROUNDS ?? 3);
const ZOOMS = (process.env.H2H_ZOOMS ?? '12,13,14,15').split(',').map(Number);
const SEG_KM = Number(process.env.H2H_SEG_KM ?? 4);
const BUF_M = Number(process.env.H2H_BUF_M ?? 500);
const VIEWS = [{ name: 'province z4', lon: -126.0, lat: 54.5, zoom: 4 }, { name: 'region z7', lon: -121.6, lat: 50.4, zoom: 7 }];

const json = (line, tag) => { try { return JSON.parse(line.slice(line.indexOf(tag) + tag.length)); } catch { return null; } };
/** The JS log's lines with `tag`, each with the device's epoch ms (logcat -v epoch). */
function tagged(d, tag) {
  return d.adb(['logcat', '-d', '-v', 'epoch', '-s', 'ReactNativeJS:*']).toString().split('\n').filter((l) => l.includes(tag))
    .map((l) => ({ at: Math.round(Number(/^\s*(\d+\.\d+)/.exec(l)?.[1]) * 1000), v: json(l, tag) })).filter((x) => x.v);
}
/** A mark in the device log; its device epoch ms. */
function mark(d, what) {
  d.sh(`log -t H2Hmark ${what}`);
  const l = d.adb(['logcat', '-d', '-v', 'epoch', '-s', 'H2Hmark:I']).toString().trim().split('\n').at(-1);
  return Math.round(Number(/^\s*(\d+\.\d+)/.exec(l)?.[1]) * 1000);
}
/** Wait until the map has been quiet (no `[pan]` line with sends or tiles) for `quietMs`, at most `capMs`. */
async function quiet(d, since, quietMs = 6000, capMs = 90_000) {
  const end = Date.now() + capMs;
  let lastBusy = Date.now();
  let seen = 0;
  while (Date.now() < end) {
    await d.sleep(2000);
    const busy = tagged(d, '[pan] ').filter((x) => x.at >= since && (x.v.sends || x.v.tiles));
    if (busy.length !== seen) { seen = busy.length; lastBusy = Date.now(); }
    else if (Date.now() - lastBusy > quietMs) return true;
  }
  return false;
}
/** The province / region colouring after a camera link: what the probe saw from `since`. */
function colouring(d, since) {
  const pan = tagged(d, '[pan] ').filter((x) => x.at >= since).map((x) => x.v);
  const busy = pan.filter((p) => p.sends);
  const acks = busy.reduce((a, p) => a + p.sends, 0);
  return {
    colourMs: busy.length ? busy.at(-1).t - since : null,
    sends: acks, labels: pan.reduce((a, p) => a + p.labels, 0), tiles: pan.reduce((a, p) => a + p.tiles, 0),
    repeats: pan.reduce((a, p) => a + p.repeats, 0),
    ackMax: Math.max(0, ...busy.map((p) => p.ackMax)),
    ackMean: acks ? Math.round(busy.reduce((a, p) => a + p.ackMean * p.sends, 0) / acks) : null,
    lagMax: Math.max(0, ...pan.map((p) => p.lagMax)),
    drawn: tagged(d, '[drawn] ').filter((x) => x.at >= since).map((x) => x.v),
  };
}
/** Satellite on (or off): the Layers sheet's ground options by id, the sheet closed. */
function ground(ctx, which) {
  ctx.flow('tap-text', { TEXT: 'Choose layers.*' });
  ctx.flow('tap-id', { ID: `option-ground\\.${which}` });
  ctx.flow('tap-text', { TEXT: 'Done' });
}
/** After an offline cold start: satellite again only if the choice was not kept (a refusal is noted, not thrown). */
function satAgain(ctx) {
  if (ctx.device.screenText().some((w) => /Mapbox|Maxar|Esri/.test(w))) return;
  try { ground(ctx, 'satellite'); } catch (e) { ctx.finding(`offline: satellite could not be chosen again: ${e.message}`); }
}
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
/** Share of the map's middle that is not one flat colour (imagery drawn ≈ high; a blank or plain map ≈ low): 0-1. */
function busyShare(ctx, file) {
  const { readPng } = ctx.png;
  const img = readPng(file);
  const at = (x, y) => { const o = (y * img.w + x) * img.ch; return [img.px[o], img.px[o + 1], img.px[o + 2]]; };
  const x0 = Math.round(img.w * 0.15), x1 = Math.round(img.w * 0.85), y0 = Math.round(img.h * 0.25), y1 = Math.round(img.h * 0.65);
  let busy = 0, n = 0;
  for (let y = y0; y < y1; y += 4) for (let x = x0; x < x1 - 4; x += 4) {
    const a = at(x, y), b = at(x + 4, y);
    n += 1; if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 12) busy += 1;
  }
  return Math.round((busy / n) * 100) / 100;
}

/** Boxes along the corridor line: every SEG_KM of river, its bounding box widened by BUF_M. [w, s, e, n] */
export function corridorBoxes(line, segKm = SEG_KM, bufM = BUF_M) {
  const R = 6371e3, rad = (x) => (x * Math.PI) / 180;
  const dist = (a, b) => 2 * R * Math.asin(Math.sqrt(Math.sin(rad(b[1] - a[1]) / 2) ** 2
    + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(rad(b[0] - a[0]) / 2) ** 2));
  const boxes = [];
  let cur = [line[0]], run = 0;
  for (let i = 1; i < line.length; i++) {
    cur.push(line[i]); run += dist(line[i - 1], line[i]);
    if (run >= segKm * 1000 || i === line.length - 1) { boxes.push(cur); cur = [line[i]]; run = 0; }
  }
  return boxes.map((pts) => {
    const lat = pts[0][1], dLat = bufM / 111_320, dLon = bufM / (111_320 * Math.cos(rad(lat)));
    const r = (v) => Math.round(v * 1e5) / 1e5;
    return [r(Math.min(...pts.map((p) => p[0])) - dLon), r(Math.min(...pts.map((p) => p[1])) - dLat),
            r(Math.max(...pts.map((p) => p[0])) + dLon), r(Math.max(...pts.map((p) => p[1])) + dLat)];
  });
}

/** The harness's link (h2h.js), then its `[h2h]` lines until `done` matches one (or the cap). */
async function harness(ctx, query, done, capMs) {
  const d = ctx.device;
  const since = mark(d, 'harness');
  d.sh(`am start -a android.intent.action.VIEW -d '${`canifishthis://testbed/h2h?${query}`}' ${d.APP_ID} >/dev/null`);
  const end = Date.now() + capMs;
  while (Date.now() < end) {
    await d.sleep(3000);
    const lines = tagged(d, '[h2h] ').filter((x) => x.at >= since).map((x) => x.v);
    const err = lines.find((l) => l.error);
    if (err) throw new Error(`harness: ${err.error}`);
    const hit = lines.find(done);
    if (hit) return { hit, lines };
  }
  throw new Error(`harness: no answer to ${query.slice(0, 80)} in ${capMs / 1000} s`);
}

export const h2h = {
  id: 'h2h',
  title: `T1155 head-to-head (${ENGINE}${HARNESS ? ', harness' : ''}): ${PARTS.join(', ')}`,
  async run(ctx) {
    const d = ctx.device;
    const out = { engine: ENGINE, harness: HARNESS, apk: path.basename(process.env.TESTBED_APK_FILE ?? ''), colour: [], theme: [], places: [], evict: null, corridor: [] };
    const file = path.join(ctx.dir, `h2h-${ENGINE}${HARNESS ? '-harness' : ''}.json`);
    const keep = () => fs.writeFileSync(file, `${JSON.stringify(out, null, 1)}\n`);
    ctx.png = await import('../lib/png.mjs');
    await d.net('wifi'); d.link('full', 'none');
    await ctx.step('the map up (cold start, Wi-Fi), on the drawn map', async () => {
      await coldStart(ctx, { ms: 120_000 });
      await toMap(ctx);
      if (d.screenText().some((w) => /Powered by Esri|Mapbox/.test(w))) ground(ctx, 'map');
      return `engine ${ENGINE}${HARNESS ? ' (harness: Mapbox Satellite, packs)' : ''}`;
    });

    if (PARTS.includes('colour')) {
      for (let r = 1; r <= ROUNDS; r++) {
        await ctx.step(`colour round ${r}/${ROUNDS}: cold start, then the province (z4) and a region (z7)`, async () => {
          d.stop(); await d.sleep(1500);
          await appUp(ctx, { ms: 90_000 });
          await d.sleep(8000);                                         // the start view coloured and at rest
          await toMap(ctx);
          const notes = [];
          for (const v of VIEWS) {
            const since = mark(d, `colour-${slug(v.name)}`);
            cameraTo(ctx, v);
            const settled = await quiet(d, since);
            const c = colouring(d, since);
            const shot = `h2h-${ENGINE}-colour-${slug(v.name)}-r${r}.png`;
            d.screenshot(path.join(ctx.dir, shot));
            out.colour.push({ round: r, view: v.name, settled, ...c, shot });
            keep();
            const drawnMs = c.drawn.map((x) => x.ms).filter((x) => x !== null);
            notes.push(`${v.name}: coloured in ${c.colourMs ?? '?'} ms (±1 s), ${c.sends} sends, ${c.labels} labels, ${c.tiles} tile events, `
              + `burst ack max ${c.ackMax} / mean ${c.ackMean} ms, JS lag max ${c.lagMax} ms, rest→full ${drawnMs.join('/') || '?'} ms${settled ? '' : ' (NOT quiet in 90 s)'}`);
          }
          return notes.join(' · ');
        });
      }
    }

    if (PARTS.includes('theme')) {
      cameraTo(ctx, { lon: -121.95, lat: 49.17, zoom: 11 });
      await d.sleep(6000);
      for (let r = 1; r <= ROUNDS; r++) {
        for (const night of ['yes', 'no']) {
          await ctx.step(`theme round ${r}/${ROUNDS}: night ${night}`, async () => {
            const since = mark(d, `theme-${night}`);
            d.sh(`cmd uimode night ${night}`);
            await d.sleep(8000);
            const swaps = tagged(d, '[swap] ').filter((x) => x.at >= since - 50).map((x) => x.v);
            out.theme.push({ round: r, night, swaps });
            keep();
            if (!swaps.length) throw new Error('no [swap] line: the style did not change');
            return swaps.map((s) => `loadMs ${s.loadMs}, paintMs ${s.paintMs}, bare ${s.bare}, kept ${s.kept} (${s.why.join('+')})`).join(' · ');
          }, { shot: night === 'yes' });
        }
      }
    }

    if (PARTS.includes('places')) {
      const places = JSON.parse(fs.readFileSync(path.join(H2H, 'places.json'), 'utf8'));
      await toMap(ctx);
      ground(ctx, 'satellite');
      for (const p of places) {
        await ctx.step(`satellite at ${p.name} (${p.lon}, ${p.lat})`, async () => {
          const shots = [];
          for (const z of [12, 14]) {
            cameraTo(ctx, { lon: p.lon, lat: p.lat, zoom: z });
            await d.sleep(9000);
            const shot = `h2h-${ENGINE}${HARNESS ? '-mbsat' : ''}-sat-${slug(p.name)}-z${z}.png`;
            d.screenshot(path.join(ctx.dir, shot));
            shots.push({ z, shot, busy: busyShare(ctx, path.join(ctx.dir, shot)) });
          }
          out.places.push({ ...p, shots });
          keep();
          return shots.map((s) => `z${s.z} ${s.shot} (busy ${s.busy})`).join(' · ');
        }, { shot: false });
      }
      ground(ctx, 'map');
    }

    if (PARTS.includes('evict') && HARNESS) {
      const A = { lon: -124.03947, lat: 51.78972, zoom: 14 };             // Chilko River
      const B = { lon: -125.49437, lat: 51.78483, zoom: 14 };             // Klinaklini River: never viewed this run
      await ctx.step('evict: satellite at Chilko online (into the cache)', async () => {
        await toMap(ctx); cameraTo(ctx, A); ground(ctx, 'satellite'); await d.sleep(12_000);
        d.screenshot(path.join(ctx.dir, 'h2h-evict-1-chilko-online.png'));
        out.evict = { online: busyShare(ctx, path.join(ctx.dir, 'h2h-evict-1-chilko-online.png')) };
        ground(ctx, 'map'); keep();
        return `busy ${out.evict.online}`;
      }, { shot: false });
      await ctx.step('evict: 40 camera moves over BC, satellite off (only the tile server\'s tiles)', async () => {
        const since = mark(d, 'evict-tour');
        for (let i = 0; i < 40; i++) {
          cameraTo(ctx, { lon: -134 + (i % 8) * 2.6, lat: 49 + Math.floor(i / 8) * 2.2, zoom: 11 + (i % 3) });
          await d.sleep(3500);
        }
        const c = colouring(d, since);
        const tl = tagged(d, '[tiles] ').filter((x) => x.at >= since).length;
        out.evict.tour = { tiles: c.tiles, labels: c.labels, tilesLines: tl };
        keep();
        return `${c.tiles} tile events, ${c.labels} labels over the tour`;
      }, { shot: false });
      await ctx.step('evict: airplane mode, cold start, satellite at Chilko (viewed) and Klinaklini (never viewed)', async () => {
        ground(ctx, 'satellite');                                         // chosen online: offline the sheet may refuse it
        await d.net('offline');
        d.stop(); await d.sleep(1500); await appUp(ctx, { ms: 90_000 }); await toMap(ctx);
        satAgain(ctx);
        cameraTo(ctx, A); await d.sleep(10_000);
        d.screenshot(path.join(ctx.dir, 'h2h-evict-2-chilko-offline.png'));
        cameraTo(ctx, B); await d.sleep(10_000);
        d.screenshot(path.join(ctx.dir, 'h2h-evict-3-klinaklini-offline.png'));
        out.evict.offlineViewed = busyShare(ctx, path.join(ctx.dir, 'h2h-evict-2-chilko-offline.png'));
        out.evict.offlineNever = busyShare(ctx, path.join(ctx.dir, 'h2h-evict-3-klinaklini-offline.png'));
        ground(ctx, 'map'); await d.net('wifi'); keep();
        return `busy: Chilko online ${out.evict.online}, offline ${out.evict.offlineViewed}; Klinaklini (never viewed) offline ${out.evict.offlineNever}`;
      }, { shot: false });
    }

    if (PARTS.includes('corridor') && HARNESS) {
      const cor = JSON.parse(fs.readFileSync(path.join(H2H, 'corridor.json'), 'utf8'));
      const boxes = corridorBoxes(cor.line);
      out.corridorSpec = { river: cor.name, km: cor.km, segKm: SEG_KM, bufM: BUF_M, boxes };
      const q = boxes.map((b) => b.join(',')).join(';');
      await ctx.step('corridor: no packs left from an earlier run', async () => {
        const { hit } = await harness(ctx, 'cmd=del&name=h2h', (l) => l.cmd === 'del-done', 120_000);
        return `deleted ${hit.deleted}`;
      }, { shot: false });
      for (const z1 of ZOOMS) {
        const last = z1 === ZOOMS.at(-1);
        await ctx.step(`corridor to z${z1}: ${cor.km} km of the Dean, ${boxes.length} boxes of ${SEG_KM} km ±${BUF_M} m`, async () => {
          const { hit, lines } = await harness(ctx, `cmd=pack&name=h2h-z${z1}&z0=0&z1=${z1}&boxes=${q}`, (l) => l.cmd === 'pack-done', 40 * 60_000);
          const per = lines.filter((l) => l.cmd === 'pack');
          out.corridor.push({ z1, ...hit, perBox: per, mbPerKm: Math.round((hit.bytes / 1e6 / cor.km) * 100) / 100 });
          keep();
          if (!last) await harness(ctx, `cmd=del&name=h2h-z${z1}`, (l) => l.cmd === 'del-done', 120_000);
          return `${(hit.bytes / 1e6).toFixed(1)} MB, ${hit.n} resources, ${(hit.ms / 1000).toFixed(0)} s · ${(hit.bytes / 1e6 / cor.km).toFixed(2)} MB per km${last ? ' (kept)' : ' (deleted)'}`;
        }, { shot: false });
      }
      await ctx.step('corridor offline: airplane mode, cold start, satellite along the Dean and beside it', async () => {
        ground(ctx, 'satellite');
        await d.net('offline');
        d.stop(); await d.sleep(1500); await appUp(ctx, { ms: 90_000 }); await toMap(ctx);
        satAgain(ctx);
        const L = cor.line, pts = [L[Math.floor(L.length * 0.1)], L[Math.floor(L.length * 0.5)], L[Math.floor(L.length * 0.9)]];
        const res = [];
        for (const [i, p] of pts.entries()) {
          for (const z of [13, ZOOMS.at(-1)]) {
            cameraTo(ctx, { lon: p[0], lat: p[1], zoom: z }); await d.sleep(9000);
            const shot = `h2h-corridor-offline-${i}-z${z}.png`;
            d.screenshot(path.join(ctx.dir, shot));
            res.push({ at: p, z, shot, busy: busyShare(ctx, path.join(ctx.dir, shot)) });
          }
        }
        // beside it: 8 km east of the middle, outside every box
        const off = [pts[1][0] + 0.12, pts[1][1]];
        cameraTo(ctx, { lon: off[0], lat: off[1], zoom: 14 }); await d.sleep(9000);
        d.screenshot(path.join(ctx.dir, 'h2h-corridor-offline-outside-z14.png'));
        res.push({ at: off, z: 14, shot: 'h2h-corridor-offline-outside-z14.png', busy: busyShare(ctx, path.join(ctx.dir, 'h2h-corridor-offline-outside-z14.png')), outside: true });
        out.corridorOffline = res;
        ground(ctx, 'map'); await d.net('wifi'); keep();
        return res.map((r) => `${r.outside ? 'outside ' : ''}z${r.z} busy ${r.busy}`).join(' · ');
      }, { shot: false });
    }
    keep();
  },
};
