// (T1545, owner 2026-12-12 "The corridor download should be handled the same way as taping on map opens card") PICK A WATER ON
// THE MAP TO SAVE ITS SATELLITE: the tap is the plain tap. At Squamish around Mashiter Creek, 360 dp (density 480 on the kept
// 1080 px phone), light, text 1.0: the Layers sheet's row; the card that waits; a tap on a named stream opens ITS card with the
// save offered over it, and Save opens the window; a tap on a stream with no name opens its card with the offer too, and Save
// opens the window on the browse map; empty ground leaves the wait; Cancel and back stop it; the offer in dark and at text 1.3.
// Put back at the end (no corridor kept, light, density, text 1.0). Not in `all`. Was `t1540-pick` (its no-name card is gone).
//   node app/tools/testbed/run.mjs t1545-pick     (pictures: out/<run>/T1545-*.png; T1545_TAG names the build's look)
import path from 'node:path';
import { closeWaters, coldStart, toMap } from './common.mjs';

const HOST = 'staging.canifishthis.ca';
const CREEK = 'gnis:14243';
/** on Mashiter Creek, a little above its mouth */
const AT = { lon: -123.103781, lat: 49.760061 };
/** the window has read the water */
const READ = /^(This part|Whole (river|creek|lake|stream|water)|From )|could not read|Finding the/;
/** the offer's words: "Save <name> for offline" */
const OFFER = /^Save .+ for offline/;
const NAMELESS = /Unnamed|Tributary|unnamed/;
const TAG = process.env.T1545_TAG ?? 'row';
/** points tried for the unnamed stream and the empty ground (percent of the screen, clear of the rail and the foot) */
const GRID = [];
for (const y of [30, 36, 42, 48, 54, 60]) for (const x of [15, 28, 41, 59, 72, 85]) GRID.push(`${x}%,${y}%`);

export const t1545Pick = {
  id: 't1545-pick',
  inAll: false,
  title: 'T1545: pick on the map is the plain tap: the card it opens offers the save (named, no name, empty ground, cancel, dark, text 1.3)',
  async run(ctx) {
    const d = ctx.device;
    const link = (u) => d.sh(`am start -a android.intent.action.VIEW -d '${u}' ${d.APP_ID} >/dev/null`);
    const camera = (z, at = AT) => link(`canifishthis://testbed/camera?lon=${at.lon}&lat=${at.lat}&zoom=${z}`);
    const shot = (n) => d.screenshot(path.join(ctx.dir, `T1545-${TAG}-${n}.png`));
    const words = () => d.screenText();
    const water = (item) => link(`https://${HOST}/?regs=${encodeURIComponent(item)}&view=map`);
    const windowOpen = () => ctx.hasId('corridor-save-cancel') || words().some((w) => READ.test(w));
    /** (owner, rc.2: "takes a very long time to show download pane") ms from the tap to the offer shown; from Save to the window read */
    const timed = { offer: [], read: [] };
    const tapTimed = async (p) => {
      d.logcatClear();
      const t0 = Date.now(); ctx.flow('tap-point', { POINT: p });
      while (Date.now() - t0 < 12_000 && !offered()) await d.sleep(250);
      if (offered()) timed.offer.push(Date.now() - t0);
      await d.sleep(500);
    };
    /** the app's own marks (`[t1545] <epoch ms> <tag>`, corridors/pickMark.ts) from the last tap: "tag +ms" from the tap */
    const marks = () => {
      const ls = d.logcatTag('ReactNativeJS').join('\n').split('\n').map((l) => /\[t1545\] (\d+) (.+)$/.exec(l)).filter(Boolean)
        .map((m) => [Number(m[1]), m[2].trim()]);
      const at = ls.map((x) => x[1]).lastIndexOf('tap');
      const from = ls.slice(Math.max(at, 0));
      return from.length ? from.map(([t, tag]) => `${tag} +${t - from[0][0]}`).join(', ') : '(no marks)';
    };
    const READDONE = /^(This part|Whole (river|creek|lake|stream|water)|From )|could not read/;
    const saveTimed = async () => {
      const t0 = Date.now(); ctx.flow('tap-id', { ID: 'pick-save-offer' });
      await ctx.until(() => words().some((w) => READDONE.test(w)), { ms: 60_000, what: 'the window read' });
      timed.read.push(Date.now() - t0); await d.sleep(3000);
    };
    const windowUp = async () => { await ctx.until(windowOpen, { ms: 60_000, what: 'the save window' }); await d.sleep(6000); };
    const cancelWindow = async () => { if (ctx.hasId('corridor-save-cancel')) { ctx.flow('tap-id', { ID: 'corridor-save-cancel' }); await d.sleep(1500); } };
    const offered = () => ctx.hasId('pick-save-offer');
    const offerWords = () => words().find((w) => OFFER.test(w)) ?? '(no offer words)';
    const startPick = async () => {
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(2500);
      ctx.flow('tap-id', { ID: 'pick-save-row' }); await d.sleep(2500);
      if (!ctx.hasId('pick-save-card')) throw new Error('no card after "Pick a water on the map"');
    };
    const cancelPick = async () => { if (ctx.hasId('pick-save-cancel')) { ctx.flow('tap-id', { ID: 'pick-save-cancel' }); await d.sleep(1500); } };
    const browseAt = async (z) => { await toMap(ctx); await closeWaters(ctx); camera(z); await d.sleep(3000); camera(z); await d.sleep(8000); };
    const tapAt = async (p) => { ctx.flow('tap-point', { POINT: p }); await d.sleep(4500); };
    const reset = async (z) => { await cancelWindow(); await cancelPick(); await browseAt(z); await startPick(); };

    const density = d.sh('wm density').toString().trim();
    await ctx.step('setup: online, light, text 1.0, 360 dp wide, no corridor kept', async () => {
      d.sh('cmd uimode night no'); await d.net('wifi');
      d.sh('settings put system font_scale 1.0'); d.sh('wm density 480');
      await coldStart(ctx);
      water(CREEK); await d.sleep(6000);
      link('canifishthis://testbed/corridor?clear=1'); await d.sleep(1500);
      return density;
    }, { shot: false, stop: true });

    await ctx.step('a named stream: the sheet, the waiting card, the tap\'s own card with the offer, the window', async () => {
      await browseAt(12.5);
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(2500);
      shot('1-sheet');
      ctx.flow('tap-id', { ID: 'pick-save-row' }); await d.sleep(2500);
      shot('2-waiting');
      for (const p of ['50%,48%', '50%,45%', '48%,50%', '52%,47%']) { await tapTimed(p); if (offered()) break; }
      if (!offered()) throw new Error('no offer after taps on Mashiter Creek');
      const card = ctx.hasId('water-close');
      shot('3-named-card');
      const said = offerWords();
      await saveTimed(); shot('4-named-window');
      await cancelWindow();
      return `the tap's card open: ${card}; ${said}; tap->offer ${timed.offer.at(-1)} ms, Save->window read ${timed.read.at(-1)} ms; MARKS ${marks()}`;
    });
    await ctx.step('a stream with no name (browse map, z14): its card with the offer, then the window on the map', async () => {
      await reset(14);
      let found = null; const seen = [];
      for (const p of GRID) {
        await tapTimed(p);
        if (offered()) {
          const said = offerWords();
          seen.push(`${p} ${said}`);
          if (NAMELESS.test(said)) { found = { p, said }; break; }
          await reset(14);
        } else if (!ctx.hasId('pick-save-card')) {
          seen.push(`${p} (wait ended)`);
          await reset(14);
        }
      }
      if (!found) throw new Error(`no unnamed stream found; offers: ${seen.join('; ') || 'none'}`);
      shot('5-unnamed-card');
      await saveTimed(); shot('6-unnamed-window');
      const head = words().find((w) => /^Save satellite for offline · /.test(w)) ?? '(no head)';
      await cancelWindow();
      return `at ${found.p}: "${found.said}"; window: ${head}; tap->offer ${timed.offer.at(-1)} ms, Save->window read ${timed.read.at(-1)} ms; MARKS ${marks()}`;
    });
    await ctx.step('empty ground: what the tap does', async () => {
      await reset(14);
      let empty = null;
      for (const p of GRID) {
        await tapAt(p);
        if (!offered() && !ctx.hasId('water-close') && ctx.hasId('pick-save-card')) { empty = p; shot('7-empty-ground'); break; }
        await reset(14);
      }
      await cancelPick();
      return `empty ground at ${empty ?? 'none found'}: the card waits, nothing opens`;
    });
    await ctx.step('Cancel and back stop the wait', async () => {
      await browseAt(12.5);
      await startPick();
      ctx.flow('tap-id', { ID: 'pick-save-cancel' }); await d.sleep(1500);
      if (ctx.hasId('pick-save-card')) throw new Error('Cancel left the card up');
      await startPick();
      d.sh('input keyevent 4'); await d.sleep(1500);
      if (ctx.hasId('pick-save-card')) throw new Error('back left the card up');
      return 'Cancel and back each put the card away';
    });
    for (const [name, prep, undo] of [
      ['dark', () => d.sh('cmd uimode night yes'), () => d.sh('cmd uimode night no')],
      ['text1.3', () => d.sh('settings put system font_scale 1.3'), () => d.sh('settings put system font_scale 1.0')],
    ]) {
      await ctx.step(`the offer, ${name}`, async () => {
        prep(); await d.sleep(3000);
        try {
          await browseAt(12.5);
          await startPick();
          for (const p of ['50%,48%', '50%,45%', '48%,50%', '52%,47%']) { await tapAt(p); if (offered()) break; }
          shot(`8-offer-${name}`);
          await cancelPick();
        } finally { undo(); await d.sleep(2000); }
      });
    }
    await ctx.step('put back: no corridor, light, density, text 1.0', async () => {
      d.sh('cmd uimode night no');
      await closeWaters(ctx);
      water(CREEK); await d.sleep(5000);
      link('canifishthis://testbed/corridor?clear=1'); await d.sleep(1500);
      d.sh('wm density reset'); d.sh('settings put system font_scale 1.0');
    }, { shot: false });
  },
};
