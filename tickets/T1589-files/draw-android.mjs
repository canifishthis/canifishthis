// T1589 speed lane (measuring script, not shipped code): the atlas variants swapped under the installed app on the
// Android emulator, and for each cell (spot x zoom) a COLD START, a camera-link jump, the FIRST FULL DRAW (camlink ->
// `[drawn]`, both JS clock) and a PAN of 8 swipes read off the map surface's SurfaceFlinger frames (as
// app/tools/testbed/scenarios/speed.mjs). Variants run in the order given (today,a4,a4,today = ABBA, so the order
// effect cancels). Run inside session.sh (it sets TESTBED_SERIAL / out/SERIAL):
//   VARIANTS=today:/path/atlas.pmtiles,a4:/path/a4.pmtiles ORDER=today,a4,a4,today OUT=/path/draw.jsonl \
//     node tickets/T1589-files/draw-android.mjs
import fs from 'node:fs';
import { APP_ID, logcatClear, logcatJs, sh, sleep, adb } from '../../app/tools/testbed/lib/device.mjs';
import { mapFrames, mapLayer, presents } from '../../app/tools/testbed/scenarios/pan.mjs';

const dev = { sh };
const ctx = { device: dev };
const VARIANTS = Object.fromEntries((process.env.VARIANTS ?? '').split(',').filter(Boolean).map((v) => v.split(':')));
const ORDER = (process.env.ORDER ?? Object.keys(VARIANTS).join(',')).split(',');
const OUT = process.env.OUT ?? 'draw.jsonl';
const ZOOMS = (process.env.ZOOMS ?? '10,11,12,14').split(',').map(Number);
const ROUNDS = Number(process.env.ROUNDS ?? 1);
const SPOTS = { fraser: [-122.05, 49.25], coast: [-125.8, 49.17], lake_district: [-121.6, 51.8] };
const SWIPES = 8;
const parse = (js, tag) => js.split('\n').filter((l) => l.includes(`[${tag}] `))
  .map((l) => { try { return JSON.parse(l.slice(l.indexOf(`[${tag}] `) + tag.length + 3)); } catch { return null; } }).filter(Boolean);
/** `[camlink]` carries no clock of its own: the device's log line time (epoch ms, `logcat -v epoch`) is the jump's start. */
const linkAt = () => { const l = adb(['logcat', '-d', '-v', 'epoch', '-s', 'ReactNativeJS:*']).toString().split('\n').filter((x) => x.includes('[camlink] ')).pop();
  const m = l && /^\s*(\d+)\.(\d+)/.exec(l); return m ? Number(m[1]) * 1000 + Number(m[2].padEnd(3, '0').slice(0, 3)) : null; };
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

adb(['root']); await sleep(2500);
const target = sh(`find /data/user/0/${APP_ID} -name 'atlas-*.pmtiles' 2>/dev/null | head -1`).trim();
if (!target) throw new Error('no installed atlas file found');
log('atlas on the device:', target, sh(`ls -l ${target}`).trim());
sh('mkdir -p /data/local/tmp/var');
if (!/orig/.test(sh('ls /data/local/tmp/var').toString())) sh(`cp ${target} /data/local/tmp/var/orig.pmtiles`);
const have = new Set();
for (const [k, p] of Object.entries(VARIANTS)) { adb(['push', p, `/data/local/tmp/var/${k}.pmtiles`], { timeout: 600_000 }); have.add(k); }

async function sample(variant, spot, z) {
  sh(`am force-stop ${APP_ID}`); await sleep(1500);
  logcatClear();
  sh(`am start -W -n ${APP_ID}/.MainActivity`);
  let t0 = Date.now();
  while (!parse(logcatJs(), 'cam').length) { if (Date.now() - t0 > 60_000) throw new Error('map never settled after launch'); await sleep(500); }
  await sleep(3000);
  const layer = mapLayer(ctx); if (!layer) throw new Error('no map layer');
  logcatClear();
  const [lon, lat] = SPOTS[spot];
  sh(`am start -a android.intent.action.VIEW -d 'canifishthis://testbed/camera?lon=${lon}&lat=${lat}&zoom=${z}' ${APP_ID} >/dev/null`);
  let cl = null, dr = null; t0 = Date.now();
  while (Date.now() - t0 < 30_000) {
    const js = logcatJs(); cl = cl ?? linkAt();
    dr = parse(js, 'drawn')[0] ?? null;
    if (cl && dr) break; await sleep(250);
  }
  const firstDrawMs = cl && dr ? Math.round(dr.t - cl) : null;
  await sleep(2500);
  const [w, h] = (/(\d+)x(\d+)/.exec(sh('wm size'))?.slice(1) ?? ['1080', '2400']).map(Number);
  const cx = Math.round(w / 2), cy = Math.round(h * 0.45), dx = Math.round(w * 0.35), dy = Math.round(h * 0.18);
  const moves = [[-dx, 0], [-dx, 0], [0, dy], [0, dy], [-dx, 0], [-dx, 0], [0, dy], [0, dy]];
  const before = new Set(presents(ctx, layer)); const times = [];
  logcatClear();
  for (const [mx, my] of moves) {
    sh(`input swipe ${cx} ${cy} ${cx + mx} ${cy + my} 350`); await sleep(900);
    times.push(...presents(ctx, layer).filter((t) => !before.has(t)));
  }
  const mf = mapFrames(times);
  const lag = parse(logcatJs(), 'pan').reduce((n, p) => Math.max(n, p.lagMax || 0), 0);
  const drawns = parse(logcatJs(), 'drawn');
  const rest = drawns.filter((d) => d.ms !== null).map((d) => d.ms).sort((a, b) => a - b);
  return { variant, spot, z, firstDrawMs, drawnMs: dr?.ms ?? null, never: dr?.never ?? null, ...mf, jsLagMax: lag,
           panRestToFullMedian: rest.length ? rest[Math.floor(rest.length / 2)] : null, panPartialFrames: drawns.reduce((n, d) => n + d.partial, 0),
           panMoves: drawns.length };
}

for (let visit = 0; visit < ORDER.length; visit++) {
  const v = ORDER[visit];
  sh(`am force-stop ${APP_ID}`); await sleep(1000);
  sh(`cat /data/local/tmp/var/${v}.pmtiles > ${target}; sync; echo 3 > /proc/sys/vm/drop_caches`);
  log(`visit ${visit + 1}/${ORDER.length}: ${v} in place`, sh(`ls -l ${target}`).trim());
  for (let r = 0; r < ROUNDS; r++) for (const spot of Object.keys(SPOTS)) for (const z of ZOOMS) {
    try {
      const s = { visit, ...(await sample(v, spot, z)) };
      fs.appendFileSync(OUT, `${JSON.stringify(s)}\n`);
      log(v, spot, `z${z}`, `first ${s.firstDrawMs} ms`, `p50 ${s.p50} p95 ${s.p95} >50 ${s.over50}/${s.frames}`);
    } catch (e) { log('FAILED', v, spot, z, e.message); fs.appendFileSync(OUT, `${JSON.stringify({ visit, variant: v, spot, z, error: e.message })}\n`); }
  }
}
sh(`am force-stop ${APP_ID}; cat /data/local/tmp/var/orig.pmtiles > ${target}; sync`);
log('original atlas put back:', sh(`ls -l ${target}`).trim());
