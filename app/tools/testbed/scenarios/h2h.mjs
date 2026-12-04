// (T1155 Work 3, exp/T1155-head-to-head) MAPLIBRE AGAINST MAPBOX, the parts the other scenarios do not measure. Engine
// neutral: it reads the pan probe's `[pan]` / `[swap]` / `[drawn]` lines (both engines log them) and, on Mapbox, the tile
// server's `[tiles]` lines. Each part is H2H_PARTS (comma list; default all three):
//
//   colour     H2H_ROUNDS cold starts; each: the camera link to the whole province (z4) then to a region (z7); from the
//              link to the last feature-state burst acknowledged (`[pan]` sends; the line closes its 1 s window, so ±1 s),
//              sections labelled, tile events, the worst / mean burst round trip, and the `[drawn]` rest → full frame.
//   theme      H2H_ROUNDS × (night on, night off) by `cmd uimode night`: the `[swap]` line's loadMs / paintMs.
//   places     satellite at the ten remote rivers (h2h/places.json) at z12 and z14: one screenshot each, on the
//              imagery the build draws (Esri in both builds today).
// No offline corridor or satellite-cache part: the app has neither yet, and the owner (2026-12-03) said this chat does
// not build them; h2h/packs.mjs estimates a corridor's tile packs from Mapbox's published rules instead.
//
//   node app/tools/testbed/run.mjs --no-r2 h2h
import fs from 'node:fs';
import path from 'node:path';
import { appUp, coldStart, toMap } from './common.mjs';
import { cameraTo } from './perf.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const H2H = path.join(HERE, '..', 'h2h');
const ENGINE = process.env.TESTBED_ENGINE === 'mapbox' ? 'mapbox' : 'maplibre';
const PARTS = (process.env.H2H_PARTS ?? 'colour,theme,places').split(',').filter(Boolean);
const ROUNDS = Number(process.env.H2H_ROUNDS ?? 3);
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
  ctx.flow('tap-id', { ID: which === 'map' ? 'option-ground\\.map' : 'option-ground\\.satellite' });
  ctx.flow('tap-text', { TEXT: 'Done' });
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

export const h2h = {
  id: 'h2h',
  title: `T1155 head-to-head (${ENGINE}): ${PARTS.join(', ')}`,
  async run(ctx) {
    const d = ctx.device;
    const out = { engine: ENGINE, apk: path.basename(process.env.TESTBED_APK_FILE ?? ''), colour: [], theme: [], places: [] };
    const file = path.join(ctx.dir, `h2h-${ENGINE}.json`);
    const keep = () => fs.writeFileSync(file, `${JSON.stringify(out, null, 1)}\n`);
    ctx.png = await import('../lib/png.mjs');
    await d.net('wifi'); d.link('full', 'none');
    await ctx.step('the map up (cold start, Wi-Fi), on the drawn map', async () => {
      await coldStart(ctx, { ms: 120_000 });
      await toMap(ctx);
      if (d.screenText().some((w) => /Powered by Esri|Mapbox/.test(w))) ground(ctx, 'map');
      return `engine ${ENGINE}`;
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
            const shot = `h2h-${ENGINE}-sat-${slug(p.name)}-z${z}.png`;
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

    keep();
  },
};
