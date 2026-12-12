// (T1524, T1376, T1154) THE SPEED BENCH: one fixed walk whose numbers go into each release's speed report
// (`speed-report.mjs`). Cold start (launch -> activity drawn, launch -> the map's first settle with every tile in), memory,
// and the SAME travelling pan (8 swipes) at the zooms a reader uses (SPEED_ZOOMS, default 10,12,14) over the Fraser Valley,
// in four arms: the drawn map, satellite, the drawn map with Private land on, and the Facts tab's Depth. Each arm x zoom is
// swiped SPEED_REPS times (default 3) from the same camera, so the report can say its spread. Frame times are the map's own
// surface (SurfaceFlinger, `pan.mjs`); the JS thread's worst lag is the pan probe's (`[pan]`, test-bed build). No pass/fail
// here: `speed.json` beside the report is the bench's output; the verdict (10 % margin, sanity ranges) is the report's.
// Not in `all`. Run `tab-times` BEFORE it in the same batch (its first open of Run timing must be the first).
//
//   node app/tools/testbed/run.mjs tab-times speed     (SPEED_COLD=n, default 5; SPEED_REPS=n; SPEED_ZOOMS=10,12,14;
//                                                        SPEED_ARMS=map,satellite,private,depth)
import fs from 'node:fs';
import path from 'node:path';
import { appUp, coldStart, toMap } from './common.mjs';
import { mapFrames, mapLayer, presents } from './pan.mjs';
import { cameraTo } from './perf.mjs';

const COLD = Number(process.env.SPEED_COLD ?? 5);
const REPS = Number(process.env.SPEED_REPS ?? 3);
const ZOOMS = (process.env.SPEED_ZOOMS ?? '10,12,14').split(',').filter(Boolean).map(Number);
const ARMS = (process.env.SPEED_ARMS ?? 'map,satellite,private,depth').split(',').filter(Boolean);
const SWIPES = 8;
/** the Fraser Valley: dense streams, lakes with depth charts, private land (perf.mjs's place) */
export const PLACE = { lon: -122.05, lat: 49.25 };

const parse = (js, tag) => js.split('\n').filter((l) => l.includes(`[${tag}] `))
  .map((l) => { try { return JSON.parse(l.slice(l.indexOf(`[${tag}] `) + tag.length + 3)); } catch { return null; } }).filter(Boolean);

/** The device's refresh rate (Hz): a frame time under one refresh is not a real number (the report's sanity range). */
function refreshHz(d) {
  // Android 15's `dumpsys display`: "renderFrameRate 60.000004" (an older one: "fps=60.0")
  const t = d.sh('dumpsys display | grep -m1 -oE "renderFrameRate [0-9.]+|fps=[0-9.]+" || true');
  const m = /([\d.]+)\s*$/.exec(t.trim());
  return m ? Math.round(Number(m[1])) : null;
}

/** One arm set up from the Rules tab's drawn map: how the reader turns it on (the Layers sheet, the Facts tab). */
async function armOn(ctx, arm) {
  await toMap(ctx);
  if (arm === 'satellite' || arm === 'private') {
    ctx.flow('tap-text', { TEXT: 'Choose layers.*' });
    await ctx.device.sleep(1200);
    ctx.flow('tap-id', { ID: arm === 'satellite' ? 'option-ground\\.satellite' : 'layer-overlay\\.private' });
    await ctx.device.sleep(800);
    ctx.flow('tap-text', { TEXT: 'Done' });
  } else if (arm === 'depth') {
    ctx.flow('tab', { TAB: 'Facts' });
    await ctx.device.sleep(1500);
    ctx.flow('tap-text', { TEXT: 'Depth' });
  }
  await ctx.timer(3000, 'the arm\'s style swap settles before the camera is placed');
}

/** The arm turned off again: the next arm (and the next scenario) starts on the plain drawn map. */
async function armOff(ctx, arm) {
  if (arm === 'satellite' || arm === 'private') {
    await toMap(ctx);
    ctx.flow('tap-text', { TEXT: 'Choose layers.*' });
    await ctx.device.sleep(1200);
    ctx.flow('tap-id', { ID: arm === 'satellite' ? 'option-ground\\.map' : 'layer-overlay\\.private' });
    await ctx.device.sleep(800);
    ctx.flow('tap-text', { TEXT: 'Done' });
    await ctx.device.sleep(1500);
    const badge = ctx.device.screenText().find((x) => /^Choose layers/.test(x)) ?? '';
    if (/\d/.test(badge)) throw new Error(`${arm} still on after turning it off: ${badge}`);
  }
  await toMap(ctx);
}

/** One travelling pan from `at`: the map surface's frames and the JS thread's worst lag. */
async function travel(ctx, layer, at) {
  const d = ctx.device;
  cameraTo(ctx, at);
  await ctx.timer(6000, 'the start view\'s tiles and colours in before the pan');
  const [w, h] = (/(\d+)x(\d+)/.exec(d.sh('wm size'))?.slice(1) ?? ['1080', '2400']).map(Number);
  const cx = Math.round(w / 2), cy = Math.round(h * 0.45), dx = Math.round(w * 0.35), dy = Math.round(h * 0.18);
  const moves = [[-dx, 0], [-dx, 0], [0, dy], [0, dy], [-dx, 0], [-dx, 0], [0, dy], [0, dy]];   // always new ground
  d.logcatClear();
  const before = new Set(presents(ctx, layer));        // the layer's history before the pan, dropped below
  const times = [];
  for (let i = 0; i < SWIPES; i++) {
    const [mx, my] = moves[i];
    d.sh(`input swipe ${cx} ${cy} ${cx + mx} ${cy + my} 350`);
    await d.sleep(900);
    times.push(...presents(ctx, layer).filter((t) => !before.has(t)));
  }
  const mf = mapFrames(times);
  const t = [...new Set(times)].sort((a, b) => a - b);
  let ms = 0;
  for (let i = 1; i < t.length; i++) { const g = (t[i] - t[i - 1]) / 1e6; if (g < 250) ms += g; }
  const pans = parse(d.logcatJs(), 'pan');
  const lagMax = pans.reduce((n, p) => Math.max(n, p.lagMax || 0), 0);
  return { ...mf, fps: ms ? Math.round((mf.frames / ms) * 1000 * 10) / 10 : 0, jsLagMax: pans.length ? lagMax : null };
}

export const speed = {
  id: 'speed', inAll: false,
  title: `The speed bench (T1524): cold start x${COLD}, memory, a travelling pan x${REPS} at z${ZOOMS.join('/')} in ${ARMS.join(', ')}`,
  async run(ctx) {
    const d = ctx.device;
    const out = { bench: 'speed/1', device: {}, cold: [], pan: {}, memPeakMb: 0, place: PLACE, swipes: SWIPES };
    const keep = () => fs.writeFileSync(path.join(ctx.dir, 'speed.json'), `${JSON.stringify(out, null, 1)}\n`);
    const mem = () => { const m = d.heap(); const mb = m && Number.isFinite(m.total) ? Math.round(m.total / 1024) : null; if (mb) out.memPeakMb = Math.max(out.memPeakMb, mb); return mb; };
    await ctx.step('the app up once (a fresh install reads its data first), the device named', async () => {
      await d.net('wifi'); d.link('full', 'none');
      await coldStart(ctx, { ms: 540_000 });
      await toMap(ctx);
      out.device = { model: d.sh('getprop ro.product.model').trim(), sdk: d.sh('getprop ro.build.version.sdk').trim(),
                     ramMb: Math.round(Number(/MemTotal:\s+(\d+)/.exec(d.sh('cat /proc/meminfo'))?.[1] ?? 0) / 1024),
                     refreshHz: refreshHz(d), serial: d.serial() };
      keep();
      return JSON.stringify(out.device);
    }, { stop: true });
    for (let i = 1; i <= COLD; i++) {
      await ctx.step(`cold start ${i}/${COLD}: launch -> activity drawn, -> the map's first settle`, async () => {
        d.stop();
        await d.sleep(1500);
        d.logcatClear();
        const t0 = Number(d.sh('date +%s%3N').trim());
        const launched = Number(/TotalTime:\s*(\d+)/.exec(d.launch())?.[1] ?? NaN);
        await appUp(ctx, { launch: false, ms: 60_000 });
        let cam = null;
        await ctx.until(() => (cam = parse(d.logcatJs(), 'cam')[0] ?? null) !== null, { ms: 30_000, what: 'the map\'s first settle ([cam] line)' });
        const mapMs = Math.round(cam.t - t0);
        await d.sleep(2000);
        const m = mem();
        out.cold.push({ activityMs: launched, mapSettledMs: mapMs, pssMb: m });
        keep();
        return `activity drawn ${launched} ms (am start -W) · map settled ${mapMs} ms ([cam], device clock) · PSS ${m} MB`;
      });
    }
    const layer = mapLayer(ctx);
    await ctx.step('the map surface found (its frames are what is timed)', async () => {
      if (!layer) throw new Error('no map surface layer in SurfaceFlinger: no frame times can be read');
      return layer;
    }, { stop: true });
    for (const arm of ARMS) {
      await ctx.step(`arm ${arm}: on`, async () => armOn(ctx, arm));
      for (const z of ZOOMS) {
        await ctx.step(`arm ${arm}, z${z}: ${REPS} x ${SWIPES} travelling swipes from ${PLACE.lon},${PLACE.lat}`, async () => {
          const reps = [];
          for (let r = 0; r < REPS; r++) { reps.push(await travel(ctx, mapLayer(ctx) ?? layer, { ...PLACE, zoom: z })); mem(); }
          out.pan[`${arm}.z${z}`] = { arm, zoom: z, reps };
          keep();
          return reps.map((x, i) => `#${i + 1}: ${x.fps} fps, ${x.frames} frames, p50 ${x.p50} / p95 ${x.p95} / p99 ${x.p99} ms, >50 ms ${x.over50}, JS lag max ${x.jsLagMax ?? '?'} ms`).join('\n');
        });
      }
      await ctx.step(`arm ${arm}: off`, async () => armOff(ctx, arm), { shot: false });
    }
    await ctx.step('memory peak (TOTAL PSS)', async () => { mem(); keep(); return `${out.memPeakMb} MB`; }, { shot: false });
  },
};
