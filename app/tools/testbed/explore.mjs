#!/usr/bin/env node
// (T255) A TOUR for writing flows: walks the screens the scenarios use and saves, for each, a screenshot and every
// word on it (out/explore/NN-name.{png,txt}). Tolerant: a step that cannot be reached is noted and the tour goes on.
// Run inside a bounded session: scripts/heavy.sh testbed 30 -- bash app/tools/testbed/session.sh -- node app/tools/testbed/explore.mjs
import fs from 'node:fs';
import path from 'node:path';
import * as d from './lib/device.mjs';
import { ScreenUnread } from './lib/dump.mjs';
import { flow } from './lib/maestro.mjs';

const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), 'out', 'explore');
fs.mkdirSync(OUT, { recursive: true });
let n = 0;
/** The screen's words; a screen that cannot be read is noted and the tour goes on (the words only name the next tap). */
function words() {
  try { return d.screenText(); } catch (e) {
    if (!(e instanceof ScreenUnread)) throw e;
    console.log(`  the screen could not be read: ${e.message}`);
    return [`(the screen could not be read: ${e.message})`];
  }
}
function save(name) {
  const base = path.join(OUT, `${String(++n).padStart(2, '0')}-${name}`);
  d.screenshot(`${base}.png`);
  fs.writeFileSync(`${base}.txt`, words().join('\n'));
  console.log(`saved ${base}`);
}
/** (T1367) Maestro clears the device log at each flow: when EXPLORE_LOG is set (the release gate), the app's FATAL / ANR lines are
 *  appended to it first, so the gate can read what the tour saw. */
function keepCrashLines() {
  if (!process.env.EXPLORE_LOG) return;
  const log = d.adb(['logcat', '-d', '-b', 'all', '-s', 'AndroidRuntime:E', 'ActivityManager:E']).toString();
  fs.appendFileSync(process.env.EXPLORE_LOG, log.split('\n').filter((l) => /FATAL EXCEPTION|ANR in |Process: /.test(l)).join('\n') + '\n');
}
function tryFlow(name, env) {
  keepCrashLines();
  const r = flow(name, env);
  if (!r.ok) console.log(`  flow ${name} ${JSON.stringify(env ?? {})} failed: ${r.said.split('\n').slice(-2).join(' / ')}`);
  return r.ok;
}
const tapText = (t) => tryFlow('tap-text', { TEXT: t });

const fresh = process.argv.includes('--fresh');
if (fresh) { d.stop(); d.clearData(); }
await d.net('wifi');
d.launch();
const t0 = Date.now();
for (let i = 0; i < 120; i++) {           // up to ~10 min for the first-run download
  const w = words();
  if (i % 6 === 0) console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${w.slice(0, 6).join(' | ').slice(0, 200)}`);
  if (w.includes('More')) break;
  await d.sleep(5000);
}
keepCrashLines();
save('first-screen');
tryFlow('dismiss-first-run'); await d.sleep(1500); save('after-dismiss');
tryFlow('open-updates-log'); await d.sleep(2000); save('updates-log');
tryFlow('updates-log-action', { ACTION: 'check' }); await d.sleep(6000); save('updates-log-checked');
d.sh('input keyevent 4'); await d.sleep(800); d.sh('input keyevent 4'); await d.sleep(800);
tapText('Rules'); await d.sleep(1500);
tryFlow('tap-text', { TEXT: 'Choose layers' }); await d.sleep(1500); save('layers');
d.sh('input keyevent 4'); await d.sleep(800);
tryFlow('report-open'); await d.sleep(1500); save('report');
d.sh('input keyevent 4'); await d.sleep(800);
// (T1315) the add page from "At my location": Cultus Lake's middle (a lake: any tap inside it picks it). Step 1, the map
// to pick the water (a tap at the map's middle, above its panel), Next to step 2, Next to step 3 (This visit), its photos.
d.addPhoto(path.join(path.dirname(new URL(import.meta.url).pathname), 'media', 'testbed-photo.jpg'));
d.geo(-121.9870, 49.0535); await d.sleep(2000);
tapText('Spots'); await d.sleep(1200);
tryFlow('tap-id', { ID: 'spots-add' }); await d.sleep(1500); save('add-1-where');
tryFlow('tap-id', { ID: 'add-mine' }); await d.sleep(2500); save('mine-1');
tapText('(While using the app|Only this time|Allow)'); await d.sleep(4000); save('mine-2');
const [W, H] = d.sh('wm size').match(/(\d+)x(\d+)/).slice(1).map(Number);
for (let i = 3; i < 12; i++) {
  const seen = words();
  if (seen.some((x) => /^Save spot and visit$/.test(x))) { save(`mine-${i}-step3`); break; }
  // step 2's parking block: its heading is drawn upper-cased (spot/parts.tsx Block)
  if (seen.some((x) => /^Water picked: /.test(x)) || seen.some((x) => /^WHERE YOU PARK/.test(x))) tapText('Next');
  else if (seen.some((x) => /Tap the stream or lake your spot is on/.test(x))) d.sh(`input tap ${W / 2} ${Math.round(H * 0.35)}`);
  await d.sleep(3000); save(`mine-${i}`);
}
tryFlow('tap-text', { TEXT: 'Add from photos' }); await d.sleep(4000); save('photo-picker');
console.log('tour done');
