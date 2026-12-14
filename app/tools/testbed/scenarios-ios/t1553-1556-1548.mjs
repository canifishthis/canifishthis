// (T1553, T1556, T1548) iPHONE (Mapbox) pictures for the map lane: the Android `t1553-1556-1548` scenario's twin.
//   PART=runs|gauge|corridor (comma list; default all). GAUGE_XY="x,y" (iOS points, e.g. 175,407: the position of a gauge dot, from a first batch's
//   dots picture): taps it with the screen recorded and extracts the frames (the water lit before the page covers the map).
//   node app/tools/testbed/run-ios.mjs t1553-1556-1548-ios        (session-ios.sh; every build is Mapbox, T1433)
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import * as dev from '../lib/device-ios.mjs';

const PART = process.env.PART ?? 'all';
const on = (p) => PART === 'all' || PART.split(',').includes(p);
const Q = process.env.CORRIDOR_Q ?? 'Mamquam';
const LINE = process.env.CORRIDOR_ROW ?? '.*Mamquam River.*';
const ON = (process.env.CORRIDOR_AT ?? '-122.926884,49.702973').split(',').map(Number);
const RIVER = (process.env.RIVER_AT ?? '-121.654,49.0985').split(',').map(Number);
// T1556: the gauge 08MH103 (Chilliwack River above Slesse Creek, a realtime station) at the middle of the map, so its dot sits at the
// map's centre (GAUGE_XY defaults to the centre in iOS points; a picture says if the tap missed).
const GAUGE = (process.env.GAUGE_AT ?? '-121.663,49.1017').split(',').map(Number);
const GZ = Number(process.env.GAUGE_Z ?? 13);

export const t15531556Ios = {
  id: 't1553-1556-1548-ios',
  inAll: false,
  title: 'T1553 Runs key dash, T1556 gauge tap lights its water, T1548 Corridors streams as on Satellite (iPhone)',
  async run(ctx) {
    const d = ctx.device;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `${n}.png`));
    const cam = (lon, lat, z) => d.openUrl(`canifishthis://testbed/camera?lon=${lon}&lat=${lat}&zoom=${z}`);
    await ctx.step('cold start', async () => { await ctx.ios.coldStart(ctx, { ms: 600_000 }); await d.sleep(4000); }, { stop: true });
    if (on('runs')) await ctx.step('T1553: the Runs key above and below the handover', async () => {
      ctx.flow('tap-point', { POINT: '60%,92%' }); await d.sleep(3000);
      for (const [name, z] of [['in', 11], ['out', 6]]) {
        cam(RIVER[0], RIVER[1], z); await d.sleep(7000);
        await d.sleep(2000);   // the Key opens by itself on the Facts tab's first look: no tap
        shot(`T1553-ios-runs-key-light-${name}`);
      }
    });
    if (on('gauge')) await ctx.step('T1556: Conditions dots, then the tap (GAUGE_XY) recorded', async () => {
      ctx.flow('tap-point', { POINT: '32%,92%' }); await d.sleep(3000);
      cam(GAUGE[0], GAUGE[1], GZ); await d.sleep(10000);
      shot('T1556-ios-conditions-dots');
      const xy = process.env.GAUGE_XY ?? '201,320';
      if (!xy) return 'no GAUGE_XY: dots only';
      const out = path.join(ctx.dir, 'T1556-ios-gauge-tap.mp4');
      const rec = spawn(d.SIMCTL, ['io', d.udid(), 'recordVideo', '--codec=h264', '--force', out], { stdio: 'ignore' });
      await d.sleep(2500);
      ctx.flow('ios-tap-at', { POINT: xy });
      await d.sleep(4000);
      rec.kill('SIGINT'); await d.sleep(3000);
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', out, '-vf', 'fps=30', path.join(ctx.dir, 'T1556-ios-frame-%03d.png')]);
      return 'recorded';
    });
    if (on('corridor')) await ctx.step('T1548: a seeded corridor at z15, the Corridors layer', async () => {
      ctx.flow('search', { Q }); await d.sleep(2000);
      ctx.flow('open-result', { LINE });
      await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: 'the water page' });
      ctx.flow('tap-id', { ID: 'water-view-map' }); await d.sleep(5000);
      d.openUrl('canifishthis://testbed/corridor?state=kept&detail=standard'); await d.sleep(8000);
      ctx.flow('tap-id', { ID: 'water-back' }); await d.sleep(3000);
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1500);
      ctx.flow('tap-id', { ID: 'option-ground\\.corridors' }); await d.sleep(1500);
      ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1500);
      cam(ON[0], ON[1], 15); await d.sleep(9000);
      shot('T1548-ios-corridors-z15-light');
      ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(2000);
      shot('T1548-ios-corridors-z15-light-key');
    });
  },
};
