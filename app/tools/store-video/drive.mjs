// STORE VIDEO, THE DEVICE HALF (T709): run INSIDE a test-bed session (app/tools/testbed/session.sh, under scripts/heavy.sh),
// which `run.mjs` starts. Pins the phone (clock, status bar, touch dots, GPS), checks the app holds the release, then drives
// each scene of checks.mjs SCENES with real taps at real speed while `adb screenrecord` records it, one clip per scene.
// Before a scene: its starting screen is checked (nothing recorded blank or stale); after it: its end state is checked
// (the water, the rule line, the colour) or the run fails. Writes <work>/raw/<scene>.mp4 and <work>/capture.json.
//
//   node app/tools/store-video/drive.mjs --work DIR --at ISO --release r-…   (TESTBED_SERIAL set by session.sh)
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as d from '../testbed/lib/device.mjs';
import { flow as tbFlow } from '../testbed/lib/maestro.mjs';
import { makeWaits } from '../testbed/lib/waits.mjs';
import { nodes, look, shown } from '../testbed/lib/screen.mjs';
import { readPng, count } from '../testbed/lib/png.mjs';
import { coldStart, closeWaters, toMap } from '../testbed/scenarios/common.mjs';
import { settledTarget } from '../testbed/scenarios/regs-open.mjs';
import { addAtMine, pickParking, saveSpot } from '../testbed/scenarios/spots.mjs';
import { SCENES, mapProblems, regsProblems, conditionsProblems, spotDaysProblems, badWords } from './checks.mjs';

const args = process.argv.slice(2), val = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const WORK = val('--work'), AT = val('--at'), RELEASE = val('--release');
if (!WORK || !AT || !RELEASE) throw new Error('drive.mjs: --work DIR --at ISO --release r-… are required (run.mjs passes them)');
const RAW = path.join(WORK, 'raw'), SHOTS = path.join(WORK, 'device');
fs.mkdirSync(RAW, { recursive: true }); fs.mkdirSync(SHOTS, { recursive: true });
const ADB = path.join(process.env.ANDROID_HOME ?? path.join(os.homedir(), 'Library/Android/sdk'), 'platform-tools/adb');

// THE PINNED STORY: one water (the Vedder: a coloured river with salmon, a gauge and a June closure), its search row, the
// spot saved on it, the day the picker goes to. The GPS sits on the Vedder at Vedder Crossing (the spot's water is picked there).
const WATER = { name: 'Vedder River', q: 'Vedder River', row: 'Stream · Region 2 · MU 2-4 · near Vedder Crossing.*' };
const SPOT = { title: 'Vedder Crossing pool', lon: -121.9666, lat: 49.0975 };
const PICK = { month: 6, day: 10 };                       // June 10: the Vedder is closed to trout then (its own rows)

const log = (s) => console.log(`[store-video] ${s}`);
const findings = [];
const ctx = {
  device: d, ...makeWaits(d),
  finding: (t) => { findings.push(t); log(`finding: ${t}`); },
  // as the test bed's runner: one more try after a beat (Maestro's own driver sometimes does not start in time, 2026-11-13);
  // the second failure stops the run with Maestro's words
  flow(name, env) {
    let r = tbFlow(name, env, { logDir: path.join(WORK, 'maestro') });
    if (!r.ok) { log(`flow ${name} failed once (${r.said.split('\n').pop() || 'see the maestro log'}): trying again`); spawnSync('sleep', ['3']); r = tbFlow(name, env, { logDir: path.join(WORK, 'maestro') }); }
    if (!r.ok) throw new Error(`flow ${name} failed: ${r.said.split('\n').slice(-3).join(' / ') || /Exception[^\n]*/.exec(r.log)?.[0] || 'see the maestro log'}`);
    return r;
  },
};
const fail = (scene, problems) => { if (problems.length) throw new Error(`${scene}: ${problems.join('; ')}`); };
const node = (ns, pred, what) => { const n = ns.find((x) => shown(x) && pred(x)); if (!n) throw new Error(`not on screen: ${what}`); return n; };
const mid = (n) => [Math.round((n.box.x0 + n.box.x1) / 2), Math.round((n.box.y0 + n.box.y1) / 2)];
const tapAt = ([x, y]) => d.sh(`input tap ${x} ${y}`);
const H = () => Number(/(\d+)x(\d+)/.exec(d.sh('wm size'))[2]);

// ---------- the phone, pinned ----------
const at = new Date(AT);
const bcHM = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Vancouver', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(at).replace(':', '');
function pinPhone() {
  d.adb(['root']); d.adb(['wait-for-device']);
  d.sh('settings put global auto_time 0');
  const u = at.toISOString();   // toybox date, UTC: MMDDhhmmYYYY.ss
  d.sh(`date -u ${u.slice(5, 7)}${u.slice(8, 10)}${u.slice(11, 13)}${u.slice(14, 16)}${u.slice(0, 4)}.${u.slice(17, 19)}`);
  const now = Number(d.sh('date +%s').trim());
  if (Math.abs(now - at.getTime() / 1000) > 120) throw new Error(`the phone's clock did not take --at ${AT} (it says ${new Date(now * 1000).toISOString()})`);
  const demo = (cmd, extra = '') => d.sh(`am broadcast -a com.android.systemui.demo -e command ${cmd} ${extra} >/dev/null`);
  d.sh('settings put global sysui_demo_allowed 1');
  demo('enter'); demo('clock', `-e hhmm ${bcHM}`); demo('battery', '-e level 100 -e plugged false');
  demo('network', '-e wifi show -e level 4 -e fully true'); demo('network', '-e mobile hide'); demo('notifications', '-e visible false');
  d.sh('settings put system show_touches 1');
  for (const p of ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION']) d.sh(`pm grant ${d.APP_ID} android.permission.${p}`);
  d.geo(SPOT.lon, SPOT.lat);
}
function unpinPhone() {
  try { d.sh('am broadcast -a com.android.systemui.demo -e command exit >/dev/null'); d.sh('settings put system show_touches 0'); d.sh('settings put global auto_time 1'); }
  catch (e) { log(`could not put the phone back (demo mode / touches / auto time): ${e.message}`); }
}

// ---------- recording ----------
/** Record one scene: screenrecord runs while `fn(mark)` drives it; `mark(name)` stamps host seconds since the recorder started. */
async function record(id, fn) {
  const remote = `/sdcard/store-video-${id}.mp4`;
  d.sh(`rm -f ${remote}`);
  const p = spawn(ADB, ['-s', d.serial(), 'shell', 'screenrecord', '--bit-rate', '20000000', '--time-limit', '60', remote], { stdio: 'ignore' });
  const t0 = Date.now();
  const marks = {};
  const mark = (k) => { marks[k] = (Date.now() - t0) / 1000; return marks[k]; };
  await ctx.timer(1600, 'the recorder starts writing; the screen stays still so the first touch is found on the clip');
  let err = null;
  try { await fn(mark); } catch (e) { err = e; }
  mark('stop');
  for (const l of d.sh('ps -A -o PID,ARGS').split('\n').filter((x) => x.includes(`screenrecord`) && x.includes(remote))) d.sh(`kill -2 ${l.trim().split(/\s+/)[0]}`);
  await new Promise((r) => { const t = setTimeout(() => { try { p.kill(); } catch { /* gone */ } r(); }, 8000); p.on('exit', () => { clearTimeout(t); r(); }); });
  if (err) throw err;
  const local = path.join(RAW, `${id}.mp4`);
  d.adb(['pull', remote, local], { timeout: 60_000 });
  if (!fs.existsSync(local) || fs.statSync(local).size < 10_000) throw new Error(`${id}: the recording ${remote} did not come back`);
  return { clip: path.relative(WORK, local), marks };
}
/** Poll the screen until `ok(nodes)` holds; returns the nodes. */
async function waitScreen(ok, what, ms = 20_000) {
  return ctx.until(async () => { let ns; try { ns = nodes(d); } catch { return null; } return ok(ns) ? ns : null; }, { ms, every: 250, what });
}
const shot = (name) => d.screenshot(path.join(SHOTS, `${name}.png`));
/** Dark red of a closed line ("Closed", the map's closed colour) within `r` px of a point, on a screenshot. */
const closedRed = (file, [x, y], r = 60) => count(readPng(file), { x: x - r, y: y - r, w: 2 * r, h: 2 * r }, (R, G, B) => R > 110 && G < 60 && B < 70);

// ---------- the run ----------
const capture = { at: AT, release: RELEASE, water: WATER.name, spot: SPOT.title, pick: PICK, scenes: {}, findings };
const save = () => fs.writeFileSync(path.join(WORK, 'capture.json'), JSON.stringify(capture, null, 2) + '\n');
try {
  log(`phone pinned to ${AT} (status bar ${bcHM}), touches shown, GPS on the Vedder`);
  pinPhone();
  await coldStart(ctx, { ms: 120_000 });
  await closeWaters(ctx); await toMap(ctx);

  // the spot the last scene opens: made once through the UI (At my location → the Vedder → its parking → named → saved)
  ctx.flow('tab', { TAB: 'Spots' });
  let ns = await look(d);
  if (!ns.some((n) => n.text === SPOT.title)) {
    log('saving the spot through the UI (first run on this phone)');
    // (T1567) the add page since T1315: Spots → Add → At my location → the water picked round the GPS pin → named → Save;
    // the test bed's own steps, so the video follows the add page when it changes
    const where = await addAtMine(ctx, { title: SPOT.title, atStep2: () => pickParking(880, 1000)(ctx) });
    if (!where.startsWith(WATER.name)) throw new Error(`the spot's water is not the ${WATER.name}: ${where}`);
    await saveSpot(ctx);
    await ctx.until(() => ctx.hasId('spot-visits'), { ms: 20_000, what: 'the saved spot\'s page (spot-visits)' });
  }
  await toMap(ctx);

  // trout mode and today, the Vedder framed: its search row opened, then Back (the map stays framed on it, T340)
  ns = await look(d);
  // (T1211) the mode is read from the rail's own switch (its Salmon checked), not from the key's words: the key is a chip now
  if (ns.find((n) => n.id === 'regs-paint-salmon')?.checked === true) { tapAt(mid(node(ns, (n) => n.id === 'regs-paint-standard', 'the TROUT mode button'))); await ctx.timer(1500, 'the mode switch'); }
  d.logcatClear();
  ctx.flow('search', { Q: WATER.q });
  ctx.flow('open-result', { LINE: WATER.row });
  await ctx.until(() => ctx.hasId('water-view-regs'), { ms: 20_000, what: `${WATER.name}'s page from search` });
  d.sh('input keyevent 4');
  const target = await settledTarget(ctx, 30_000, 3000);
  if (!target) throw new Error(`the app named no tap target for ${WATER.name} (no [target] line)`);
  capture.target = target;
  await ctx.settle({ ms: 8000, frame: true });

  // 1. MAP → TAP → ITS RULES
  ns = await look(d);
  fail('map-tap (before)', [...mapProblems(ns), ...badWords(ns)]);
  shot('01-before');
  capture.scenes['map-tap'] = await record('map-tap', async (mark) => {
    mark('tap'); tapAt([target.x, target.y]); mark('last');
    const after = await waitScreen((x) => regsProblems(x, WATER.name).length === 0, `${WATER.name}'s rules after the tap`);
    mark('checked');
    fail('map-tap (after)', badWords(after));
    await ctx.timer((SCENES[0].hold + 1.2) * 1000, 'the rules stay on screen for the scene\'s hold');
    shot('01-after');
  });
  save();

  // 2. THE DAY PICKER: a day in June, the river turns closed. The sheet's layout changes month by month (rows, the year
  //    note), so it is read OFF the record first, month by month, and then played back at a person's pace.
  d.sh('input keyevent 4');
  ns = await waitScreen((x) => mapProblems(x).length === 0, 'the map back, framed on the Vedder, coloured for today');
  const pickBtn = mid(node(ns, (n) => n.id === 'map-day-pick', 'the map\'s day picker'));
  const route = [];
  tapAt(pickBtn); ns = await waitScreen((x) => x.some((n) => n.id === 'day-grid'), 'the day sheet');
  const monthOf = (x) => /^(\w+) (\d{4})\./.exec(x.find((n) => n.id === 'day-grid')?.desc ?? '')?.[1];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  for (let i = 0; i < 12 && MONTHS.indexOf(monthOf(ns)) + 1 !== PICK.month; i++) {
    const back = MONTHS.indexOf(monthOf(ns)) + 1 > PICK.month;
    const b = mid(node(ns, (n) => n.desc === (back ? 'Previous month' : 'Next month'), 'the month button'));
    route.push(b); tapAt(b);
    const was = monthOf(ns);
    ns = await waitScreen((x) => monthOf(x) && monthOf(x) !== was, 'the next month in the sheet');
  }
  const dayRe = new RegExp(`^\\w+, ${MONTHS[PICK.month - 1]} ${PICK.day}(,|$)`);
  const dayCell = mid(node(ns, (n) => dayRe.test(n.desc), `${MONTHS[PICK.month - 1]} ${PICK.day} in the sheet`));
  const done = mid(node(ns, (n) => n.text === 'Done', 'the sheet\'s Done'));
  // back to today, the sheet closed: the same start the record then makes
  tapAt(mid(node(ns, (n) => n.text === 'Today' && n.box.y0 > ns.find((x) => x.id === 'day-grid').box.y1, 'the sheet\'s Today')));
  await ctx.timer(500, 'the sheet takes today');
  tapAt(mid(node(await look(d), (n) => n.text === 'Done', 'Done')));
  ns = await waitScreen((x) => mapProblems(x).length === 0 && !x.some((n) => n.id === 'day-grid'), 'the map on today, the sheet closed');
  await ctx.settle({ ms: 6000, frame: true });
  shot('02-before');
  const dayLabel = `\\w+, ${MONTHS[PICK.month - 1]} ${PICK.day}`;
  capture.scenes.day = await record('day', async (mark) => {
    mark('tap'); tapAt(pickBtn);
    await ctx.timer(900, 'a person reads the sheet');
    for (const b of route) { tapAt(b); await ctx.timer(420, 'a person tapping through months'); }
    await ctx.timer(300, 'a person finds the day'); tapAt(dayCell);
    await ctx.timer(550, 'a person reaches for Done'); tapAt(done); mark('last');
    const after = await waitScreen((x) => mapProblems(x, { day: dayLabel }).length === 0 && !x.some((n) => n.id === 'day-grid'), `the map coloured for ${MONTHS[PICK.month - 1]} ${PICK.day}`);
    mark('checked');
    fail('day (after)', badWords(after));
    await ctx.timer((SCENES[1].hold + 1.2) * 1000, 'the recoloured map stays for the scene\'s hold');
    const f = shot('02-after');
    const red = closedRed(f, [target.x, target.y]);
    if (red < 150) throw new Error(`day (after): the Vedder at the tap point is not drawn closed on ${MONTHS[PICK.month - 1]} ${PICK.day} (${red} closed-red pixels near ${target.x},${target.y})`);
    capture.closedRedPixels = red;
  });
  save();

  // 3. SALMON: back to today (off the record), then the SALMON mode button
  ns = await look(d);
  tapAt(pickBtn); ns = await waitScreen((x) => x.some((n) => n.id === 'day-grid'), 'the day sheet');
  tapAt(mid(node(ns, (n) => n.text === 'Today' && n.box.y0 > ns.find((x) => x.id === 'day-grid').box.y1, 'the sheet\'s Today')));
  await ctx.timer(500, 'the sheet takes today');
  tapAt(mid(node(await look(d), (n) => n.text === 'Done', 'Done')));
  ns = await waitScreen((x) => mapProblems(x).length === 0 && !x.some((n) => n.id === 'day-grid'), 'the map on today again');
  await ctx.settle({ ms: 6000, frame: true });
  const salmonBtn = mid(node(ns, (n) => n.id === 'regs-paint-salmon', 'the SALMON mode button'));
  shot('03-before');
  capture.scenes.salmon = await record('salmon', async (mark) => {
    mark('tap'); tapAt(salmonBtn); mark('last');
    const after = await waitScreen((x) => mapProblems(x, { mode: 'salmon' }).length === 0, 'the map in salmon mode');
    mark('checked');
    fail('salmon (after)', badWords(after));
    await ctx.timer((SCENES[2].hold + 1.2) * 1000, 'the salmon map stays for the scene\'s hold');
    shot('03-after');
  });
  save();

  // 4. CONDITIONS: trout mode back, the Vedder's page opened by the same tap, then its Conditions tab and a scroll to the chart
  ns = await look(d);
  tapAt(mid(node(ns, (n) => n.id === 'regs-paint-standard', 'the GAME FISH mode button')));
  await waitScreen((x) => mapProblems(x).length === 0, 'trout mode back');
  tapAt([target.x, target.y]);
  ns = await waitScreen((x) => regsProblems(x, WATER.name).length === 0, `${WATER.name}'s rules`);
  await ctx.settle({ ms: 5000 });
  const condTab = mid(node(ns, (n) => n.id === 'water-view-conditions', 'the Conditions tab'));
  const regsTab = mid(node(ns, (n) => n.id === 'water-view-regs', 'the Rules tab'));
  // (T1567) A REHEARSAL, off camera: the drag below flings on past its end, by more than the 26 px a frame with the gauge's
  // whole name can spare (run 4 cut the name, run 7 lost the chart's foot), and reading the screen to correct it on camera
  // costs ~2 s a read (run 8: the scene ran 12 s, the cut 35 s). So the same drag is made once here, its fling measured,
  // the page scrolled back to its top, and the scene's one drag is shortened by that fling.
  const DRAG_X = 1062, DRAG_TO = 650, TITLE_AT = 640;   // the gauge's name lands just under the page's header (~625)
  tapAt(condTab);
  await ctx.settle({ ms: 3500 });
  const r0 = nodes(d);
  const title0 = node(r0, (n) => n.id === 'gauge-title', "the gauge's name").box;
  const titleH = title0.y1 - title0.y0;   // its whole height, before any scroll can clip it under the header
  const want = Math.max(0, Math.min(1500, title0.y0 - TITLE_AT));
  if (want > 0) d.sh(`input swipe ${DRAG_X} ${DRAG_TO + want} ${DRAG_X} ${DRAG_TO} 900`);
  await ctx.timer(2000, 'the rehearsal\'s fling ends');
  const r1 = node(nodes(d), (n) => n.id === 'gauge-title', "the gauge's name after the rehearsal").box;
  const moved = title0.y1 - r1.y1;   // by its bottom edge: the top may be clipped under the header
  const fling = Math.max(0, moved - want);
  log(`rehearsal: a ${want} px drag moved the page ${moved} px (fling ${fling} px); the scene drags ${Math.max(0, want - fling)} px`);
  for (let i = 0; i < 3; i++) d.sh('input swipe 540 700 540 2200 120');   // back to the page's top
  await ctx.timer(1500, 'the page is back at its top');
  tapAt(regsTab);
  await waitScreen((x) => regsProblems(x, WATER.name).length === 0, `${WATER.name}'s rules again`);
  await ctx.settle({ ms: 3000 });
  shot('04-before');
  const screenH = H();
  capture.scenes.conditions = await record('conditions', async (mark) => {
    mark('tap'); tapAt(condTab);
    await ctx.timer(1900, 'a person reads the day\'s estimate (the check after the scene proves the view opened)');
    // one drag in the page's right gutter, shortened by the rehearsal's fling (above): the gauge's name lands whole under
    // the header with the chart below it (the check below fails the run if it does not)
    const dy = Math.max(0, want - fling);
    // at the rehearsal's speed (its duration shortened in step), so it flings as far as the rehearsal did
    if (dy > 0) d.sh(`input swipe ${DRAG_X} ${DRAG_TO + dy} ${DRAG_X} ${DRAG_TO} ${Math.max(150, Math.round(900 * dy / want))}`);
    mark('last');
    const opts = { water: WATER.name, release: RELEASE, screenH, titleH };
    const x = await waitScreen((y) => conditionsProblems(y, opts).length === 0, 'the gauge, its reading and its chart on screen', 8000)
      .catch((e) => { throw new Error(`${e.message}: ${conditionsProblems(nodes(d), opts).join('; ')}`); });
    mark('checked');
    fail('conditions (after)', badWords(x));
    await ctx.timer((SCENES[3].hold + 1.2) * 1000, 'the chart stays for the scene\'s hold');
    shot('04-after');
  });
  save();

  // 5. A SAVED SPOT: the water closed, the Spots tab, the spot: its page with its parking and its next few days
  await closeWaters(ctx); await toMap(ctx);
  ns = await waitScreen((x) => mapProblems(x).length === 0, 'the map');
  await ctx.settle({ ms: 6000, frame: true });
  const spotsTab = mid(node(ns, (n) => n.desc === 'Spots' || n.text === 'SPOTS', 'the Spots tab'));
  // where the spot's row sits in the list, read off the record (then back to the map, the scene's start)
  tapAt(spotsTab);
  const spotRow = mid(node(await waitScreen((y) => y.some((n) => n.text === SPOT.title), 'the Spots list with the spot'), (n) => n.text === SPOT.title, 'the spot\'s row'));
  ctx.flow('tab', { TAB: 'Rules' });
  ns = await waitScreen((x) => mapProblems(x).length === 0, 'the map');
  await ctx.settle({ ms: 6000, frame: true });
  shot('05-before');
  capture.scenes.spot = await record('spot', async (mark) => {
    mark('tap'); tapAt(spotsTab);
    await ctx.timer(1000, 'a person finds the spot in the list');
    tapAt(spotRow);
    mark('last');
    const x = await waitScreen((y) => spotDaysProblems(y, { title: SPOT.title, screenH }).length === 0, 'the spot\'s page with its next few days', 10_000)
      .catch((e) => { throw new Error(`${e.message}: ${spotDaysProblems(nodes(d), { title: SPOT.title, screenH }).join('; ')}`); });
    mark('checked');
    fail('spot (after)', badWords(x));
    await ctx.timer((SCENES[4].hold + 1.2) * 1000, 'the spot\'s days stay for the scene\'s hold');
    shot('05-after');
  });
  save();
  capture.ok = true;
} catch (e) {
  capture.ok = false; capture.error = e.message;
  try { shot('FAILED'); } catch { /* the screenshot is a courtesy; the error above is the report */ }
  log(`FAILED: ${e.message}`);
} finally {
  unpinPhone();
  save();
}
process.exit(capture.ok ? 0 : 1);
