// T1589 speed lane (measuring script, not shipped code): the iOS simulator twin of draw-android.mjs. The atlas variants
// are swapped under the installed app (the simulator's files are plain Mac files); each cell (spot x zoom) is a COLD
// START, a camera-link jump, the FIRST FULL DRAW (`[camlink]` -> `[drawn]`, JS clock) and a PAN of 8 swipes (one
// Maestro flow) read off the app's `[pan]` lines (frames the map drew, per second) and `[drawn]` lines. The simulator
// has no frame-interval source we can read natively: the number is frames per second while moving and the share of
// frames drawn with tiles missing. Run inside session-ios.sh:
//   VARIANTS=today:/path/atlas.pmtiles,a4:/path/a4.pmtiles ORDER=today,a4,a4,today OUT=/path/draw-ios.jsonl \
//     node tickets/T1589-files/draw-ios.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { APP_ID, SIMCTL, udid, simctl, sleep, launch, stop, openUrl, dataDir } from '../../app/tools/testbed/lib/device-ios.mjs';
import { runYaml } from '../../app/tools/testbed/lib/ios-flow.mjs';

const VARIANTS = Object.fromEntries((process.env.VARIANTS ?? '').split(',').filter(Boolean).map((v) => v.split(':')));
const ORDER = (process.env.ORDER ?? Object.keys(VARIANTS).join(',')).split(',');
const OUT = process.env.OUT ?? 'draw-ios.jsonl';
const ZOOMS = (process.env.ZOOMS ?? '10,11,12,14').split(',').map(Number);
const ROUNDS = Number(process.env.ROUNDS ?? 1);
const SPOTS = { fraser: [-122.05, 49.25], coast: [-125.8, 49.17], lake_district: [-121.6, 51.8] };
const LOG = path.join(os.tmpdir(), `draw-ios-${process.pid}.log`);
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const logFd = fs.openSync(LOG, 'w');
const osLog = spawn(SIMCTL, ['spawn', udid(), 'log', 'stream', '--style', 'compact', '--level', 'debug', '--predicate', 'process == "CanIFish"'],
  { stdio: ['ignore', logFd, 'ignore'] });
process.on('exit', () => { try { osLog.kill(); } catch { /* gone */ } });
const mark = () => fs.statSync(LOG).size;
/** `[camlink]` carries no clock of its own: its log line's time (the Mac's local time, ms) is the jump's start. */
function linkAt(m) {
  const b = fs.readFileSync(LOG).subarray(Math.max(0, m)).toString('utf8').split('\n').filter((l) => l.includes('[camlink] '))[0];
  const x = b && /^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d):(\d\d)\.(\d{3})/.exec(b);
  return x ? new Date(+x[1], +x[2] - 1, +x[3], +x[4], +x[5], +x[6], +x[7]).getTime() : null;
}
function since(m, tag) {
  const b = fs.readFileSync(LOG).subarray(Math.max(0, m)).toString('utf8');
  return b.split('\n').filter((l) => l.includes(`[${tag}] `)).map((l) => { try { return JSON.parse(l.slice(l.indexOf(`[${tag}] `) + tag.length + 3)); } catch { return null; } }).filter(Boolean);
}

const data = dataDir().toString().trim();
const found = execFileSync('find', [data, '-name', 'atlas-*.pmtiles']).toString().trim().split('\n').filter(Boolean);
if (found.length !== 1) throw new Error(`expected one installed atlas, found ${found.length}: ${found.join(' ')}`);
const target = found[0];
log('atlas in the simulator:', target, fs.statSync(target).size);
const keep = path.join(os.tmpdir(), 'draw-ios-orig.pmtiles');
if (!fs.existsSync(keep)) fs.copyFileSync(target, keep);

// 8 swipes in ONE Maestro flow (a JVM start per swipe would dominate the pan)
const flow = `appId: ${APP_ID}\n---\n` + ['80%, 45%|25%, 45%', '80%, 45%|25%, 45%', '50%, 30%|50%, 55%', '50%, 30%|50%, 55%', '80%, 45%|25%, 45%', '80%, 45%|25%, 45%', '50%, 30%|50%, 55%', '50%, 30%|50%, 55%']
  .map((s) => { const [a, b] = s.split('|'); return `- swipe: { start: "${a}", end: "${b}", duration: 350 }\n`; }).join('');

async function sample(variant, spot, z) {
  try { stop(); } catch { /* not running */ } await sleep(2000);
  let m = mark(); launch();
  let t0 = Date.now();
  while (!since(m, 'cam').length) { if (Date.now() - t0 > 90_000) throw new Error('map never settled after launch'); await sleep(500); }
  await sleep(3500);
  m = mark();
  const [lon, lat] = SPOTS[spot];
  openUrl(`canifishthis://testbed/camera?lon=${lon}&lat=${lat}&zoom=${z}`);
  let cl = null, dr = null; t0 = Date.now();
  while (Date.now() - t0 < 40_000) {
    cl = cl ?? linkAt(m); dr = since(m, 'drawn')[0] ?? null;
    if (cl && dr) break; await sleep(250);
  }
  const firstDrawMs = cl && dr ? Math.round(dr.t - cl) : null;
  await sleep(3000);
  m = mark();
  const r = runYaml(os.tmpdir(), `pan-${process.pid}`, flow);
  await sleep(1500);
  const pans = since(m, 'pan'), drawns = since(m, 'drawn');
  const frames = pans.reduce((n, p) => n + (p.frames ?? 0) + (p.full ?? 0), 0);
  const secs = pans.length;
  const moveFrames = drawns.reduce((n, d) => n + d.frames, 0), partial = drawns.reduce((n, d) => n + d.partial, 0);
  const rest = drawns.filter((d) => d.ms !== null).map((d) => d.ms).sort((a, b) => a - b);
  return { variant, spot, z, firstDrawMs, drawnMs: dr?.ms ?? null, never: dr?.never ?? null, flowOk: r.ok, flowMs: r.ms,
           panSeconds: secs, framesPerBusySecond: secs ? Math.round((frames / secs) * 10) / 10 : null, framesTotal: frames,
           moveFrames, partial, partialPct: moveFrames ? Math.round((partial / moveFrames) * 1000) / 10 : null,
           restToFullMedian: rest.length ? rest[Math.floor(rest.length / 2)] : null, jsLagMax: pans.reduce((n, p) => Math.max(n, p.lagMax || 0), 0),
           moves: drawns.length };
}

for (let visit = 0; visit < ORDER.length; visit++) {
  const v = ORDER[visit];
  try { stop(); } catch { /* not running */ } await sleep(1500);
  fs.copyFileSync(VARIANTS[v], target);
  log(`visit ${visit + 1}/${ORDER.length}: ${v} in place`, fs.statSync(target).size);
  for (let r = 0; r < ROUNDS; r++) for (const spot of Object.keys(SPOTS)) for (const z of ZOOMS) {
    try {
      const s = { visit, ...(await sample(v, spot, z)) };
      fs.appendFileSync(OUT, `${JSON.stringify(s)}\n`);
      log(v, spot, `z${z}`, `first ${s.firstDrawMs} ms`, `${s.framesPerBusySecond} fps-busy, partial ${s.partialPct}%`);
    } catch (e) { log('FAILED', v, spot, z, e.message); fs.appendFileSync(OUT, `${JSON.stringify({ visit, variant: v, spot, z, error: e.message })}\n`); }
  }
}
try { stop(); } catch { /* not running */ }
fs.copyFileSync(keep, target);
log('original atlas put back:', fs.statSync(target).size);
