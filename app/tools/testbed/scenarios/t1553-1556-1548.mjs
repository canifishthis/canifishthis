// (T1553, T1556, T1548) THE MAP LANE'S PHONE PICTURES (Mapbox AVD; not in `all`; needs the seeded-corridor link of `corridors`):
//   T1553  the Runs key opened above and below the handover, light and dark: "Passing through" is the dashed line.
//   T1556  Conditions, a gauge dot tapped (GAUGE_XY="x,y" in screen px, after a first batch showed where the dots are): the
//          screen recorded, its frames extracted, so the map's lit water shows in the frames before the gauge page covers it.
//   T1548  a seeded kept corridor at z14, 15, 16: the Corridors layer, then the Satellite layer, light and dark.
//   PART=runs|gauge|corridor (default all); RIVER_AT="lon,lat" for the Conditions camera (default the Chilliwack River).
//   node app/tools/testbed/run.mjs t1553-1556-1548        (session.sh; every build is Mapbox, T1433)
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { coldStart, openWater, toMap } from './common.mjs';
import { adbSpawn, adb } from '../lib/device.mjs';

const PART = process.env.PART ?? 'all';
const on = (p) => PART === 'all' || PART.split(',').includes(p);
const Q = process.env.CORRIDOR_Q ?? 'Mamquam';
const ROW = process.env.CORRIDOR_ROW ?? '.*Mamquam River.*';
const RIVER = (process.env.RIVER_AT ?? '-121.654,49.0985').split(',').map(Number);

export const t15531556 = {
  id: 't1553-1556-1548',
  inAll: false,
  title: 'T1553 Runs key dash, T1556 gauge tap lights its water, T1548 Corridors layer streams as on Satellite',
  async run(ctx) {
    const d = ctx.device;
    const night = (v) => d.sh(`cmd uimode night ${v ? 'yes' : 'no'}`);
    const link = (u) => d.sh(`am start -a android.intent.action.VIEW -d '${u}' ${d.APP_ID} >/dev/null`);
    const shot = (n) => d.screenshot(path.join(ctx.dir, `${n}.png`));
    const cam = (lon, lat, z) => link(`canifishthis://testbed/camera?lon=${lon}&lat=${lat}&zoom=${z}`);

    await ctx.step('start: wifi, light, cold start', async () => { night(false); await d.net('wifi'); d.link('full', 'none'); await coldStart(ctx); await toMap(ctx); }, { stop: true });

    if (on('runs')) await ctx.step('T1553: the Runs key, above and below the handover, light and dark', async () => {
      ctx.flow('tab', { TAB: 'Facts' }); await d.sleep(3000);
      for (const [name, z] of [['in', 11], ['out', 6]]) {
        cam(RIVER[0], RIVER[1], z); await d.sleep(7000);
        for (const dark of [false, true]) {
          night(dark); await d.sleep(4000);
          ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(2000);
          shot(`T1553-phone360-runs-key-${dark ? 'dark' : 'light'}-${name}`);
          ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(800);
        }
      }
      night(false);
    });

    if (on('gauge')) await ctx.step('T1556: Conditions, the gauge dots (and the tap, with GAUGE_XY)', async () => {
      ctx.flow('tab', { TAB: 'Conditions' }); await d.sleep(3000);
      cam(RIVER[0], RIVER[1], 11); await d.sleep(10000);
      shot('T1556-phone360-conditions-dots');
      const xy = process.env.GAUGE_XY;
      if (!xy) return 'no GAUGE_XY: dots only';
      const rec = adbSpawn(['shell', 'screenrecord', '--time-limit', '6', '--bit-rate', '8000000', '/sdcard/g1556.mp4']);
      await d.sleep(1500);
      d.sh(`input tap ${xy.replace(',', ' ')}`);
      await d.sleep(5000);
      rec.kill(); await d.sleep(1500);
      const out = path.join(ctx.dir, 'T1556-gauge-tap.mp4');
      adb(['pull', '/sdcard/g1556.mp4', out]);
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', out, '-vf', 'fps=30', path.join(ctx.dir, 'T1556-frame-%03d.png')]);
      return 'recorded';
    });

    if (on('corridor')) await ctx.step('T1548: a kept corridor at z14-16, Corridors layer then Satellite layer', async () => {
      await openWater(ctx, { q: Q, row: ROW, view: 'map' }); await d.sleep(5000);
      d.logcatClear();
      link('canifishthis://testbed/corridor?state=kept&detail=standard');
      await ctx.until(() => d.logcatJs().includes('"kept"'), { ms: 30_000, what: 'the kept corridor line' });
      const l = d.logcatJs().split('\n').find((x) => x.includes('[corridor]') && x.includes('"kept"'));
      const at = JSON.parse(l.slice(l.indexOf('{'))).on;
      await d.sleep(4000);
      await toMap(ctx);
      for (const [layer, id] of [['corridors', 'option-ground\\.corridors'], ['satellite', 'option-ground\\.satellite']]) {
        ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1500);
        ctx.flow('scroll-to-id', { ID: id }); await d.sleep(600);
        ctx.flow('tap-id', { ID: id }); await d.sleep(1500);
        ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1500);
        for (const z of [14, 15, 16]) {
          cam(at[0], at[1], z); await d.sleep(9000);
          for (const dark of [false, true]) { night(dark); await d.sleep(3500); shot(`T1548-phone360-${layer}-z${z}-${dark ? 'dark' : 'light'}`); }
          night(false); await d.sleep(2500);
          if (z === 15) { ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(2000); shot(`T1548-phone360-${layer}-z${z}-light-key`); ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(800); }
        }
      }
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1500);
      ctx.flow('tap-id', { ID: 'option-ground\\.map' }); await d.sleep(800); ctx.flow('tap-text', { TEXT: 'Done' });
      link('canifishthis://testbed/corridor?clear=1'); await d.sleep(1500);
      return JSON.stringify(at);
    });
  },
};
