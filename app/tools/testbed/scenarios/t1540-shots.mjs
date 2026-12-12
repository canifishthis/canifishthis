// (T1540 proposal, branch proposal/0121-t1540: never merged) SAVE ANY WATER IN VIEW FROM THE LAYERS SHEET: Today and the
// options A (the list in the sheet), B (pick on the map), C (the list's own sheet), each on the browse map and on a water's Map
// tab, at Squamish around Mashiter Creek. Each: the sheet, the step that picks a water, the save window it opens. 360 dp
// (density 480 on the kept 1080 px phone), light, text 1.0; put back at the end (no corridor kept, density, text 1.0). Not in `all`.
//   node app/tools/testbed/run.mjs t1540-shots     (pictures: out/<run>/T1540-<option>-<map>-<n>-<step>.png)
//   T1540_ONLY=a,b   only those options
import path from 'node:path';
import { coldStart, toMap } from './common.mjs';

const HOST = 'staging.canifishthis.ca';
const CREEK = 'gnis:14243';
/** on Mashiter Creek, a little above its mouth */
const AT = { lon: -123.103781, lat: 49.760061 };
const OPTIONS = (process.env.T1540_ONLY ?? 'today,a,b,c').split(',');
/** the window's range line: it has read the water */
const READ = /^(This part|Whole (river|creek|lake|stream|water)|From )|could not read|Finding the/;

export const t1540Shots = {
  id: 't1540-shots',
  inAll: false,
  title: 'T1540 proposal: save any water in view from the Layers sheet (Today, A, B, C; browse map and a water\'s Map tab)',
  async run(ctx) {
    const d = ctx.device;
    const link = (u) => d.sh(`am start -a android.intent.action.VIEW -d '${u}' ${d.APP_ID} >/dev/null`);
    const camera = (z, at = AT) => link(`canifishthis://testbed/camera?lon=${at.lon}&lat=${at.lat}&zoom=${z}`);
    const flag = (name, on) => link(`canifishthis://testbed/flag?name=${name}&on=${on ? 1 : 0}`);
    const shot = (n) => d.screenshot(path.join(ctx.dir, `T1540-${n}.png`));
    const words = () => d.screenText();
    const water = (item) => link(`https://${HOST}/?regs=${encodeURIComponent(item)}&view=map`);
    const layers = async () => { ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(2500); };
    const windowUp = async () => {
      await ctx.until(() => words().some((w) => READ.test(w)) || ctx.hasId('corridor-save-cancel'), { ms: 60_000, what: 'the save window' });
      await d.sleep(6000);
    };
    const cancel = async () => {
      if (ctx.hasId('corridor-save-cancel')) { ctx.flow('tap-id', { ID: 'corridor-save-cancel' }); await d.sleep(1500); }
    };
    /** B: tap the map around a point (percent of the screen) until a save window opens; what it opened */
    const pickAt = async (points) => {
      for (const p of points) {
        ctx.flow('tap-point', { POINT: p }); await d.sleep(4000);
        if (ctx.hasId('corridor-save-cancel') || words().some((w) => READ.test(w))) return p;
      }
      return null;
    };
    const setOption = async (o) => {
      for (const x of ['a', 'b', 'c']) { flag(`t1540${x}`, o === x); await d.sleep(500); }
    };

    const density = d.sh('wm density').toString().trim();
    await ctx.step('setup: online, light, text 1.0, 360 dp wide, no corridor kept', async () => {
      d.sh('cmd uimode night no'); await d.net('wifi');
      d.sh('settings put system font_scale 1.0'); d.sh('wm density 480');
      await coldStart(ctx);
      water(CREEK); await d.sleep(6000);
      link('canifishthis://testbed/corridor?clear=1'); await d.sleep(1500);
      await toMap(ctx);
      return density;
    }, { shot: false, stop: true });

    for (const o of OPTIONS) {
      await ctx.step(`${o}: the browse map`, async () => {
        await setOption(o);
        await toMap(ctx);
        camera(12.5); await d.sleep(3000); camera(12.5); await d.sleep(8000);
        await layers();
        shot(`${o}-browse-1-sheet`);
        const said = words().filter((w) => /in view|Save|Pick|Zoom in|Creek|River|Lake/.test(w)).slice(0, 14).join(' | ');
        if (o === 'today') { ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1200); return `sheet: ${said}`; }
        if (o === 'a') {
          ctx.flow('scroll-to-id', { ID: 'in-view-list' }); await d.sleep(800);
          d.sh('input swipe 540 1900 540 1300 500'); await d.sleep(1000);
          shot(`${o}-browse-2-pick`);
          ctx.flow('tap-text', { TEXT: 'Mashiter Creek' });
        } else if (o === 'b') {
          ctx.flow('tap-id', { ID: 'in-view-pick' }); await d.sleep(2500);
          shot(`${o}-browse-2-pick`);
          const p = await pickAt(['50%,48%', '50%,45%', '48%,50%', '52%,47%', '50%,52%']);
          if (!p) { shot(`${o}-browse-3-window`); return `sheet: ${said}; no tap opened a window`; }
        } else {
          ctx.flow('tap-id', { ID: 'in-view-open-list' }); await d.sleep(2500);
          shot(`${o}-browse-2-pick`);
          ctx.flow('tap-text', { TEXT: 'Mashiter Creek' });
        }
        await windowUp(); shot(`${o}-browse-3-window`);
        await cancel();
        return `sheet: ${said}`;
      });
      await ctx.step(`${o}: Mashiter Creek's Map tab`, async () => {
        water(CREEK); await d.sleep(8000);
        await ctx.until(() => ctx.hasId('satellite-home-rail'), { ms: 30_000, what: 'the download button on the map' });
        await layers();
        shot(`${o}-water-1-sheet`);
        const said = words().filter((w) => /in view|Save|Pick|Creek|River|Lake|Open now/.test(w)).slice(0, 14).join(' | ');
        let picked = 'Mashiter Creek';
        if (o === 'today') {
          ctx.flow('tap-id', { ID: 'satellite-home-layers' }); await d.sleep(2500);
          for (let i = 0; i < 8 && !ctx.hasId('satellite-block-main'); i++) { d.sh('input swipe 540 2150 540 1550 400'); await d.sleep(800); }
          shot(`${o}-water-2-pick`);
          ctx.flow('tap-id', { ID: 'satellite-block-main' });
        } else if (o === 'a') {
          ctx.flow('scroll-to-id', { ID: 'in-view-list' }); await d.sleep(800);
          d.sh('input swipe 540 1900 540 1300 500'); await d.sleep(1000);
          shot(`${o}-water-2-pick`);
          picked = words().find((w) => /Mamquam River|Squamish River|Stawamus River|Cheekye River/.test(w)) ?? 'Mashiter Creek';
          ctx.flow('tap-text', { TEXT: picked });
        } else if (o === 'b') {
          ctx.flow('tap-id', { ID: 'in-view-pick' }); await d.sleep(2500);
          shot(`${o}-water-2-pick`);
          const p = await pickAt(['20%,30%', '80%,30%', '25%,20%', '75%,20%', '50%,30%']);
          picked = p ? `a tap at ${p}` : 'nothing';
        } else {
          ctx.flow('tap-id', { ID: 'in-view-open-list' }); await d.sleep(2500);
          shot(`${o}-water-2-pick`);
          picked = words().find((w) => /Mamquam River|Squamish River|Stawamus River|Cheekye River/.test(w)) ?? 'Mashiter Creek';
          ctx.flow('tap-text', { TEXT: picked });
        }
        await windowUp(); shot(`${o}-water-3-window`);
        const head = words().slice(0, 6).join(' | ');
        await cancel();
        return `sheet: ${said}; picked ${picked}; window: ${head}`;
      });
    }

    await ctx.step('put back: options off, no corridor, density, text 1.0', async () => {
      await setOption(null);
      water(CREEK); await d.sleep(5000);
      link('canifishthis://testbed/corridor?clear=1'); await d.sleep(1500);
      d.sh('wm density reset'); d.sh('settings put system font_scale 1.0');
    }, { shot: false });
  },
};
