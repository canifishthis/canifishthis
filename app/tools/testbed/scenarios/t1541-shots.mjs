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
/** a coast: the Squamish River's mouth on Howe Sound (seeded, online: the sea outside its outline must be the Map's sea) */
const MOUTH = { lon: -123.163, lat: 49.692 };

export const t1541Shots = {
  id: 't1541-shots',
  inAll: false,
  title: 'T1541: Corridors at z11, z12.5, z14 keeps the Map layer\'s ground outside the saved satellite, online and offline',
  async run(ctx) {
    const d = ctx.device;
    const link = (u) => d.sh(`am start -a android.intent.action.VIEW -d '${u}' ${d.APP_ID} >/dev/null`);
    const camera = (z, at = AT) => link(`canifishthis://testbed/camera?lon=${at.lon}&lat=${at.lat}&zoom=${z}`);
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

    // T1541_QUICK=1: the review's re-shoot alone (Mashiter Creek and the Squamish River SEEDED, online: Corridors z12.5 on
    // the creek and z12.5 at the river's mouth), no download
    if (process.env.T1541_QUICK === '1') {
      await ctx.step('quick: online, light, text 1.0, 360 dp', async () => {
        d.sh('cmd uimode night no'); await d.net('wifi');
        d.sh('settings put system font_scale 1.0'); d.sh('wm density 480');
        await coldStart(ctx); await toMap(ctx);
      }, { shot: false, stop: true });
      await ctx.step('quick: Mashiter Creek and the Squamish River seeded; Corridors z12.5 on the creek and at the mouth', async () => {
        for (const item of [CREEK, 'gnis:25671']) {
          link(`https://${HOST}/?regs=${encodeURIComponent(item)}&view=map`); await d.sleep(6000);
          link('canifishthis://testbed/corridor?state=kept&detail=standard'); await d.sleep(6000);
        }
        await toMap(ctx); await choose('corridors'); await d.sleep(4000);
        for (const [n, at] of [['corridors-online-z12.5', AT], ['coast-z12.5', MOUTH]]) {
          camera(12.5, at); await d.sleep(3000); camera(12.5, at); await d.sleep(12_000); shot(n);
        }
        const line = d.logcatTag('ReactNativeJS').filter((l) => l.includes('"ground"')).pop();
        return line ? line.slice(line.indexOf('{')) : '(no ground line)';
      });
      await ctx.step('quick: put back (no corridor, Map, density, text size 1.0)', async () => {
        link('canifishthis://testbed/corridor?clear=1'); await d.sleep(2000);
        await choose('map');
        d.sh('wm density reset'); d.sh('settings put system font_scale 1.0');
      }, { shot: false });
      return;
    }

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

    // airplane mode FIRST: no satellite of the corridor seen online yet, so what shows offline is the saved packs alone
    // (the engine's ambient cache holds what was seen online, and the app never clears it)
    for (const [net, zooms] of [['offline', [12.5, 14]], ['online', [11, 12.5, 14]]]) {
      await ctx.step(`Corridors, ${net}: ${zooms.map((z) => `z${z}`).join(', ')}`, async () => {
        if (net === 'offline') { await d.net('offline'); await d.sleep(3000); }
        await toMap(ctx);
        if (net === 'offline') await choose('corridors');
        for (const z of zooms) { camera(z); await d.sleep(9000); shot(`corridors-${net}-z${z}`); }
        if (net === 'offline') { await d.net('wifi'); await d.sleep(3000); }
        const line = d.logcatTag('ReactNativeJS').filter((l) => l.includes('"ground"')).pop();
        return line ? line.slice(line.indexOf('{')) : '(no ground line)';
      });
    }
    await ctx.step('the Map layer at z12.5 (to compare the outside with)', async () => {
      await choose('map'); camera(12.5); await d.sleep(8000); shot('map-z12.5');
    });
    await ctx.step('a coast: the Squamish River seeded (online), its mouth on Howe Sound at z11 and z12.5', async () => {
      link(`https://${HOST}/?regs=${encodeURIComponent('gnis:25671')}&view=map`); await d.sleep(6000);   // the Squamish River
      link('canifishthis://testbed/corridor?state=kept&detail=standard'); await d.sleep(8000);
      await toMap(ctx);
      await choose('corridors');
      await d.sleep(4000);                                       // the water's own framing done first
      for (const z of [11, 12.5]) { camera(z, MOUTH); await d.sleep(3000); camera(z, MOUTH); await d.sleep(10_000); shot(`coast-z${z}`); }
      const line = d.logcatTag('ReactNativeJS').filter((l) => l.includes('"ground"')).pop();
      return line ? line.slice(line.indexOf('{')) : '(no ground line)';
      link('canifishthis://testbed/corridor?clear=1'); await d.sleep(2000);
    });
    await ctx.step('put back: the corridor removed, Map, density, text size 1.0', async () => {
      d.sh('wm density reset'); d.sh('settings put system font_scale 1.0');   // first: the kept phone's own size (1.0, the default)
      await d.net('wifi');
      await coldStart(ctx);                                                          // nothing open over the tabs
      await removeAll();
      if (ctx.hasId('offline-imagery')) throw new Error('the corridor could not be removed');
      await toMap(ctx);
    }, { shot: false });
  },
};
