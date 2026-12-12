// (T1540, owner 2026-12-12 "B: pick on the map") PICK A WATER ON THE MAP TO SAVE ITS SATELLITE, at Squamish around Mashiter
// Creek, 360 dp (density 480 on the kept 1080 px phone), light, text 1.0: on the browse map and on Mashiter Creek's Map tab, the
// Layers sheet, the card that waits, and the window the tap opens; a tap on a stream with no name; a tap on empty ground; the
// card in dark and at text 1.3. Put back at the end (no corridor kept, light, density, text 1.0). Not in `all`.
//   node app/tools/testbed/run.mjs t1540-pick     (pictures: out/<run>/T1540-*.png)
import path from 'node:path';
import { coldStart, toMap } from './common.mjs';

const HOST = 'staging.canifishthis.ca';
const CREEK = 'gnis:14243';
/** on Mashiter Creek, a little above its mouth */
const AT = { lon: -123.103781, lat: 49.760061 };
/** the window has read the water */
const READ = /^(This part|Whole (river|creek|lake|stream|water)|From )|could not read|Finding the/;
const HINT = /^Tap a creek, river or lake on the map/;
const NO_NAME = /^This stream has no name/;
/** points tried for the unnamed stream and the empty ground (percent of the screen, clear of the rail and the foot) */
const GRID = [];
for (const y of [30, 36, 42, 48, 54, 60]) for (const x of [15, 28, 41, 59, 72, 85]) GRID.push(`${x}%,${y}%`);

export const t1540Pick = {
  id: 't1540-pick',
  inAll: false,
  title: 'T1540: pick a water on the map to save its satellite (browse map and a water\'s Map tab; no name; empty ground; dark; text 1.3)',
  async run(ctx) {
    const d = ctx.device;
    const link = (u) => d.sh(`am start -a android.intent.action.VIEW -d '${u}' ${d.APP_ID} >/dev/null`);
    const camera = (z, at = AT) => link(`canifishthis://testbed/camera?lon=${at.lon}&lat=${at.lat}&zoom=${z}`);
    const shot = (n) => d.screenshot(path.join(ctx.dir, `T1540-${n}.png`));
    const words = () => d.screenText();
    const water = (item) => link(`https://${HOST}/?regs=${encodeURIComponent(item)}&view=map`);
    const windowOpen = () => ctx.hasId('corridor-save-cancel') || words().some((w) => READ.test(w));
    const windowUp = async () => { await ctx.until(windowOpen, { ms: 60_000, what: 'the save window' }); await d.sleep(6000); };
    const cancelWindow = async () => { if (ctx.hasId('corridor-save-cancel')) { ctx.flow('tap-id', { ID: 'corridor-save-cancel' }); await d.sleep(1500); } };
    const startPick = async () => {
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(2500);
      ctx.flow('tap-id', { ID: 'pick-save-row' }); await d.sleep(2500);
      if (!ctx.hasId('pick-save-card')) throw new Error('no card after "Pick a water on the map"');
    };
    const browseAt = async (z) => { await toMap(ctx); camera(z); await d.sleep(3000); camera(z); await d.sleep(8000); };
    const tapAt = async (p) => { ctx.flow('tap-point', { POINT: p }); await d.sleep(3500); };

    const density = d.sh('wm density').toString().trim();
    await ctx.step('setup: online, light, text 1.0, 360 dp wide, no corridor kept', async () => {
      d.sh('cmd uimode night no'); await d.net('wifi');
      d.sh('settings put system font_scale 1.0'); d.sh('wm density 480');
      await coldStart(ctx);
      water(CREEK); await d.sleep(6000);
      link('canifishthis://testbed/corridor?clear=1'); await d.sleep(1500);
      return density;
    }, { shot: false, stop: true });

    await ctx.step('the browse map: the sheet, the card, the window', async () => {
      await browseAt(12.5);
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(2500);
      shot('browse-1-sheet');
      ctx.flow('tap-id', { ID: 'pick-save-row' }); await d.sleep(2500);
      shot('browse-2-card');
      for (const p of ['50%,48%', '50%,45%', '48%,50%', '52%,47%']) { await tapAt(p); if (windowOpen()) break; }
      await windowUp(); shot('browse-3-window');
      const head = words().find((w) => /^Save satellite for offline · /.test(w)) ?? '(no head)';
      await cancelWindow();
      return head;
    });
    await ctx.step('Mashiter Creek\'s Map tab: the sheet, the card, the window', async () => {
      water(CREEK); await d.sleep(8000);
      await ctx.until(() => ctx.hasId('satellite-home-rail'), { ms: 30_000, what: 'the download button on the map' });
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(2500);
      shot('water-1-sheet');
      ctx.flow('tap-id', { ID: 'pick-save-row' }); await d.sleep(2500);
      shot('water-2-card');
      for (const p of ['20%,30%', '80%,30%', '25%,20%', '50%,30%']) { await tapAt(p); if (windowOpen()) break; }
      await windowUp(); shot('water-3-window');
      const head = words().find((w) => /^Save satellite for offline · /.test(w)) ?? '(no head)';
      await cancelWindow();
      return head;
    });
    await ctx.step('a stream with no name, and empty ground (browse map, z14): what each tap does', async () => {
      await browseAt(14);
      await startPick();
      let noName = null, empty = null; const opened = [];
      for (const p of GRID) {
        if (noName && empty) break;
        await tapAt(p);
        const w = words();
        if (windowOpen()) {
          opened.push(`${p} ${w.find((x) => /^Save satellite for offline · /.test(x)) ?? ''}`);
          await cancelWindow(); await toMap(ctx); await startPick();
        } else if (w.some((x) => NO_NAME.test(x))) {
          if (!noName) { noName = p; shot('noname'); }
          ctx.flow('tap-id', { ID: 'pick-save-cancel' }); await d.sleep(1200); await startPick();
        } else if (!empty && w.some((x) => HINT.test(x)) && ctx.hasId('pick-save-card')) {
          empty = p; shot('empty-ground');
        }
      }
      const left = ctx.hasId('pick-save-card');
      if (left) { ctx.flow('tap-id', { ID: 'pick-save-cancel' }); await d.sleep(1200); }
      return `no name at ${noName ?? 'none found'}; empty ground at ${empty ?? 'none found'} (card stays, nothing opens); windows opened at: ${opened.join('; ') || 'none'}`;
    });
    await ctx.step('back stops the wait', async () => {
      await browseAt(12.5);
      await startPick();
      d.sh('input keyevent 4'); await d.sleep(1500);
      const gone = !ctx.hasId('pick-save-card');
      if (!gone) throw new Error('back left the card up');
      return 'back put the card away';
    });
    for (const [name, prep, undo] of [
      ['dark', () => d.sh('cmd uimode night yes'), () => d.sh('cmd uimode night no')],
      ['text1.3', () => d.sh('settings put system font_scale 1.3'), () => d.sh('settings put system font_scale 1.0')],
    ]) {
      await ctx.step(`the card, ${name}`, async () => {
        prep(); await d.sleep(3000);
        try {
          await browseAt(12.5);
          await startPick();
          shot(`card-${name}`);
          ctx.flow('tap-id', { ID: 'pick-save-cancel' }); await d.sleep(1200);
        } finally { undo(); await d.sleep(2000); }
      });
    }
    await ctx.step('put back: no corridor, light, density, text 1.0', async () => {
      d.sh('cmd uimode night no');
      water(CREEK); await d.sleep(5000);
      link('canifishthis://testbed/corridor?clear=1'); await d.sleep(1500);
      d.sh('wm density reset'); d.sh('settings put system font_scale 1.0');
    }, { shot: false });
  },
};
