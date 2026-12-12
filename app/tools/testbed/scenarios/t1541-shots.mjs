// (T1541, owner 2026-12-11 "A: normal map outside") THE CORRIDORS LAYER KEEPS THE MAP'S GROUND: the saved satellite inside
// the outline, the Map layer's look outside (roads, names, our parks, lakes, rule lines on the map's paper), at z11, z12.5
// and z14, online and offline. One real save (Mashiter Creek, Standard, about 11 MB) so offline has its tiles; removed at
// the end. 360 dp (density 480 on the kept 1080 px phone; put back). Not in `all`.
//   node app/tools/testbed/run.mjs t1541-shots     (pictures: out/<run>/T1541-*.png)
import path from 'node:path';
import { coldStart, toMap } from './common.mjs';
import { SAVE_SIZE_LINE } from '../lib/app-words.mjs';

const HOST = 'staging.canifishthis.ca';
const CREEK = 'gnis:14243';
/** on Mashiter Creek, a little above its mouth (the corridor's middle) */
const AT = { lon: -123.103781, lat: 49.760061 };

export const t1541Shots = {
  id: 't1541-shots',
  inAll: false,
  title: 'T1541: Corridors at z11, z12.5, z14 keeps the Map layer\'s ground outside the saved satellite, online and offline',
  async run(ctx) {
    const d = ctx.device;
    const link = (u) => d.sh(`am start -a android.intent.action.VIEW -d '${u}' ${d.APP_ID} >/dev/null`);
    const camera = (z) => link(`canifishthis://testbed/camera?lon=${AT.lon}&lat=${AT.lat}&zoom=${z}`);
    const shot = (n) => d.screenshot(path.join(ctx.dir, `T1541-${n}.png`));
    const text = () => d.screenText();
    const LAYER = { map: 'option-ground\\.map', corridors: 'option-ground\\.corridors' };
    const choose = async (layer) => {
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1500);
      ctx.flow('scroll-to-id', { ID: LAYER[layer] }); await d.sleep(600);
      ctx.flow('tap-id', { ID: LAYER[layer] }); await d.sleep(1200);
      ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1500);
    };
    const offlinePage = async (rows = true) => {
      await toMap(ctx);
      ctx.flow('tab', { TAB: 'More' }); await d.sleep(1500);
      ctx.flow('scroll-to', { TEXT: 'Offline maps' });
      ctx.flow('tap-text', { TEXT: 'Offline maps' }); await d.sleep(2500);
      if (rows) { ctx.flow('scroll-to', { TEXT: '.*Wi-Fi only' }); await d.sleep(1000); }  // the page's foot: the satellite rows' status lines in sight
    };
    const removeAll = async () => {
      await offlinePage(false);
      ctx.flow('scroll-to', { TEXT: '.*Wi-Fi only' });
      for (let i = 0; i < 5 && ctx.hasId('offline-imagery'); i++) { ctx.flow('tap-text', { TEXT: 'Remove' }); await d.sleep(2500); }
    };
    const scale = d.sh('settings get system font_scale').toString().trim() || '1.0';

    await ctx.step('setup: online, light, text 1.0, 360 dp, no corridor kept', async () => {
      d.sh('cmd uimode night no'); await d.net('wifi');
      d.sh('settings put system font_scale 1.0'); d.sh('wm density 480');
      await coldStart(ctx);
      await removeAll();
      if (ctx.hasId('offline-imagery')) throw new Error('an earlier corridor could not be removed');
      await toMap(ctx);
    }, { shot: false, stop: true });

    await ctx.step('save Mashiter Creek (Standard, whole) and wait until it is kept', async () => {
      link(`https://${HOST}/?regs=${encodeURIComponent(CREEK)}&view=map`); await d.sleep(6000);
      await ctx.until(() => ctx.hasId('satellite-home-rail'), { ms: 30_000, what: 'the download button on the map' });
      ctx.flow('tap-id', { ID: 'satellite-home-rail' }); await d.sleep(1500);
      for (let i = 0; i < 8 && !ctx.hasId('satellite-block-main'); i++) { d.sh('input swipe 540 2150 540 1550 400'); await d.sleep(800); }
      ctx.flow('tap-id', { ID: 'satellite-block-main' });
      await ctx.until(() => text().some((w) => SAVE_SIZE_LINE.test(w)), { ms: 60_000, what: 'the size line' });
      ctx.flow('tap-id', { ID: 'option-standard' }); await d.sleep(1500);
      ctx.flow('tap-id', { ID: 'corridor-save-download' }); await d.sleep(3000);
      await offlinePage();
      await ctx.until(() => text().some((w) => /^Kept on this device · /.test(w)) || text().some((w) => /Download failed/.test(w)),
                      { ms: 10 * 60_000, every: 5000, what: 'Kept on this device' });
      if (text().some((w) => /Download failed/.test(w))) throw new Error('the download failed');
      return text().find((w) => /^Kept on this device · /.test(w));
    });

    for (const [net, zooms] of [['online', [11, 12.5, 14]], ['offline', [12.5, 14]]]) {
      await ctx.step(`Corridors, ${net}: ${zooms.map((z) => `z${z}`).join(', ')}`, async () => {
        if (net === 'offline') { await d.net('offline'); await d.sleep(3000); }
        await toMap(ctx);
        if (net === 'online') await choose('corridors');
        for (const z of zooms) { camera(z); await d.sleep(9000); shot(`corridors-${net}-z${z}`); }
        if (net === 'offline') { await d.net('wifi'); await d.sleep(3000); }
      });
    }
    await ctx.step('the Map layer at z12.5 (to compare the outside with)', async () => {
      await choose('map'); camera(12.5); await d.sleep(8000); shot('map-z12.5');
    });
    await ctx.step('put back: the corridor removed, Map, density, text size', async () => {
      d.sh('wm density reset'); d.sh(`settings put system font_scale ${scale}`);   // first: the kept phone's own size
      await d.net('wifi');
      await coldStart(ctx);                                                          // nothing open over the tabs
      await removeAll();
      if (ctx.hasId('offline-imagery')) throw new Error('the corridor could not be removed');
      await toMap(ctx);
    }, { shot: false });
  },
};
