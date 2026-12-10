// (T1493 D1) PHONE SHOTS FOR A PR: one fixed walk of the real app (Mapbox release APK, staging data) for the pictures and the
// short video `phone-shot.sh` puts on the PR: the map, a spot added at Cultus Lake (the add page, "Skip: spot only"), its
// page, the map with the new pin, the water page of Cultus Lake on three views; then the spot is deleted again (by its own
// title). Spec: tickets/T1493-files/spec-phone-shot.md. The step list is the PR comment's picture list: a step with `shot`
// is a picture. Ends with the native-crash check (lib/native-crash.mjs) over the whole logcat. Not in `all`.
//
//   scripts/heavy.sh phone-shot 30 -- bash app/tools/testbed/session.sh -- node app/tools/testbed/run.mjs phone-shot --no-r2 --out <dir>
//
// Writes <dir>/phone-shot.mp4 (the screen recording) and <dir>/phone-shot-crashes.txt (one line per native crash/ANR).
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { addAtMine, saveSpot } from './spots.mjs';
import { coldStart, toMap, openWater, closeWaters } from './common.mjs';
import { nativeCrashes } from '../lib/native-crash.mjs';

const LAKE = { lon: -121.9870, lat: 49.0535 };
const MINE = 'PR shot';

export const phoneShot = {
  id: 'phone-shot', inAll: false, title: 'T1493 phone shots for a PR: map, a spot, a water (pictures + video, native-crash check)',
  async run(ctx) {
    const d = ctx.device;
    const title = `${MINE} ${Date.now().toString(36).slice(-5)}`;
    const sdcard = '/sdcard/phone-shot.mp4';
    let rec = null;
    const stopRecording = async () => {
      if (!rec) return;
      d.sh('pkill -2 screenrecord || true');                // the device's own recorder, SIGINT: the mp4 is finished properly
      await new Promise((r) => { rec.once('exit', r); setTimeout(r, 8000); });
      rec = null;
      await d.sleep(1500);
      try { d.adb(['pull', sdcard, path.join(ctx.dir, 'phone-shot.mp4')]); d.sh(`rm -f ${sdcard}`); } catch (e) { ctx.finding(`the video was not pulled: ${e.message}`); }
    };
    try {
      await ctx.step('setup: GPS on Cultus Lake, online, cold start, recording', async () => {
        d.geo(LAKE.lon, LAKE.lat);
        await d.net('wifi');
        d.logcatClear();
        d.adb(['logcat', '-b', 'all', '-c']);
        await coldStart(ctx);
        d.sh(`rm -f ${sdcard}`);
        rec = spawn('adb', ['-s', d.serial(), 'shell', 'screenrecord', '--time-limit', '180', '--size', '720x1600', '--bit-rate', '3000000', sdcard], { stdio: 'ignore' });
      }, { shot: false, stop: true });
      await ctx.step('Map', async () => { await toMap(ctx); await d.sleep(2500); });
      await ctx.step(`Add spot: Spots, Add, At my location, "${title}"`, async () => addAtMine(ctx, { title }), { stop: true, shot: false });
      await ctx.step('The saved spot (Skip: spot only)', async () => { await saveSpot(ctx, { skip: true }); await d.sleep(1500); }, { stop: true });
      await ctx.step('Map with the new pin', async () => {
        await toMap(ctx);
        d.sh(`am start -a android.intent.action.VIEW -d 'canifishthis://testbed/camera?lon=${LAKE.lon}&lat=${LAKE.lat}&zoom=14' ${d.APP_ID} >/dev/null`);
        await d.sleep(4000);
      });
      for (const [view, label] of [['regs', 'Cultus Lake: rules'], ['conditions', 'Cultus Lake: conditions'], ['map', 'Cultus Lake: map']]) {
        await ctx.step(label, async () => { await openWater(ctx, { q: 'Cultus Lake', row: 'Lake · .*', view }); await d.sleep(2500); });
      }
      await ctx.step('Clean up: the spot deleted again', async () => {
        await closeWaters(ctx);
        await toMap(ctx);
        ctx.flow('tab', { TAB: 'Spots' });
        await ctx.waitText(new RegExp(title), 15_000);
        ctx.flow('tap-text', { TEXT: title });
        await ctx.until(() => ctx.hasId('spot-title'), { ms: 8000, what: 'the spot page' });
        ctx.flow('spot-delete');
        await d.sleep(2000);
      }, { shot: false });
    } finally {
      await stopRecording();
    }
    await ctx.step('No native crash or ANR in the whole log', async () => {
      const log = d.adb(['logcat', '-d', '-b', 'all'], { maxBuffer: 256 * 1024 * 1024 }).toString();
      const hits = nativeCrashes(log, d.APP_ID);
      fs.writeFileSync(path.join(ctx.dir, 'phone-shot-crashes.txt'), hits.map((h) => `${h}\n`).join(''));
      if (hits.length) throw new Error(`${hits.length} native crash/ANR line(s): ${hits[0]}`);
    }, { shot: false });
  },
};
