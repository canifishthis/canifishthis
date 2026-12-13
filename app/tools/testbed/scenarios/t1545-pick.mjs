// (T1545, owner 2026-12-13 "for downloading a corridor we go into layer click pick on map then click a stream it then should
// open the download menu") PICK A WATER ON THE MAP TO SAVE ITS SATELLITE: the tap is the plain tap and the SAVE WINDOW opens at
// once (no card to press). At Squamish around Mashiter Creek, 360 dp (density 480 on the kept 1080 px phone), light, text 1.0:
// the Layers sheet's row; the card that waits; a tap on a named stream opens its window (no water card); a tap on a stream with no name opens ITS page
// ("Unnamed stream · Region N") on its Map tab with the same window (owner 2026-12-13, "A: Map tab for unnamed"); a plain tap (no pick) on it opens the page and its Map tab; empty ground leaves the wait; Cancel and back stop it; the wait in dark and at text 1.3. Marks from
// the app (tap -> window drawn -> read done) are in each step's note. Put back at the end (no corridor kept, light, density,
// text 1.0). Not in `all`. Was `t1540-pick`.
//   node app/tools/testbed/run.mjs t1545-pick     (pictures: out/<run>/T1545-*.png)
import path from 'node:path';
import { closeWaters, coldStart, toMap } from './common.mjs';

const HOST = 'staging.canifishthis.ca';
const CREEK = 'gnis:14243';
/** on Mashiter Creek, a little above its mouth */
const AT = { lon: -123.103781, lat: 49.760061 };
/** the window has read the water */
const NAMELESS = /Unnamed stream · Region \d+/;
const TAG = 'pick';
/** points tried for the unnamed stream and the empty ground (percent of the screen, clear of the rail and the foot) */
const GRID = [];
for (const y of [30, 36, 42, 48, 54, 60]) for (const x of [15, 28, 41, 59, 72, 85]) GRID.push(`${x}%,${y}%`);

export const t1545Pick = {
  id: 't1545-pick',
  inAll: false,
  title: 'T1545: pick on the map: a tap on a stream opens its save window at once (named, no name, empty ground, cancel, dark, text 1.3)',
  async run(ctx) {
    const d = ctx.device;
    const link = (u) => d.sh(`am start -a android.intent.action.VIEW -d '${u}' ${d.APP_ID} >/dev/null`);
    const camera = (z, at = AT) => link(`canifishthis://testbed/camera?lon=${at.lon}&lat=${at.lat}&zoom=${z}`);
    const shot = (n) => d.screenshot(path.join(ctx.dir, `T1545-${TAG}-${n}.png`));
    const words = () => d.screenText();
    const water = (item) => link(`https://${HOST}/?regs=${encodeURIComponent(item)}&view=map`);
    /** ms from the tap to the window shown (the CANCEL button of the save window is up), and to its read done */
    const timed = { window: [], read: [] };
    const tapTimed = async (p) => {
      d.logcatClear();
      const t0 = Date.now(); ctx.flow('tap-point', { POINT: p });
      while (Date.now() - t0 < 12_000 && !windowShown()) await d.sleep(250);
      if (windowShown()) timed.window.push(Date.now() - t0);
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
    const windowShown = () => ctx.hasId('corridor-save-cancel');
    const readWait = async () => {
      const t0 = Date.now();
      await ctx.until(() => words().some((w) => READDONE.test(w)), { ms: 60_000, what: 'the window read' });
      timed.read.push(Date.now() - t0); await d.sleep(3000);
    };
    const cancelWindow = async () => { if (ctx.hasId('corridor-save-cancel')) { ctx.flow('tap-id', { ID: 'corridor-save-cancel' }); await d.sleep(1500); } };
    const windowHead = () => words().find((w) => /^Save .* for offline/.test(w) || /^Save satellite for offline/.test(w)) ?? '(no head)';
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

    await ctx.step('a named stream: the sheet, the waiting card, the tap opens the save window', async () => {
      await browseAt(12.5);
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(2500);
      shot('1-sheet');
      ctx.flow('tap-id', { ID: 'pick-save-row' }); await d.sleep(2500);
      shot('2-waiting');
      for (const p of ['50%,48%', '50%,45%', '48%,50%', '52%,47%']) { await tapTimed(p); if (windowShown()) break; }
      if (!windowShown()) throw new Error('no save window after taps on Mashiter Creek');
      // a named water's window sits on that water's Map tab (T1540: the save is of the whole water), so its page is behind it:
      // the check is that the window is up at once and is that water's, not that no page exists
      const card = ctx.hasId('water-close');
      if (!/Mashiter/.test(windowHead())) throw new Error(`the window is not Mashiter Creek's: ${windowHead()}`);
      await readWait(); shot('3-named-window');
      const head = windowHead();
      await cancelWindow();
      return `water page behind the window: ${card}; ${head}; tap->window ${timed.window.at(-1)} ms, read ${timed.read.at(-1)} ms; MARKS ${marks()}`;
    });
    let unnamedAt = null;
    await ctx.step('a stream with no name (browse map, z14): the tap opens its page on the Map tab, with the window', async () => {
      await reset(14);
      let found = null; const seen = [];
      for (const p of GRID) {
        await tapTimed(p);
        if (windowShown()) {
          const said = words().find((w) => NAMELESS.test(w)) ?? '';
          seen.push(`${p} ${windowHead()} ${said}`);
          if (said) { found = { p, said }; break; }
          await cancelWindow(); await reset(14);
        } else if (!ctx.hasId('pick-save-card')) {
          seen.push(`${p} (wait ended)`);
          await reset(14);
        }
      }
      if (!found) throw new Error(`no unnamed stream found; taps: ${seen.join('; ') || 'none'}`);
      unnamedAt = found.p;
      // the page is the stream's own (T1545): its close button and its title are up, behind the window
      if (!ctx.hasId('water-close')) throw new Error('the unnamed stream\'s page did not open under the window');
      if (!words().some((w) => NAMELESS.test(w))) throw new Error('the page is not titled "Unnamed stream · Region N"');
      await readWait(); shot('4-unnamed-window');
      const head = windowHead();
      await cancelWindow();
      return `at ${found.p}: "${found.said}"; window: ${head}; tap->window ${timed.window.at(-1)} ms, read ${timed.read.at(-1)} ms; MARKS ${marks()}`;
    });
    await ctx.step('an unnamed page\'s Map tab by a plain tap (no pick)', async () => {
      if (!unnamedAt) throw new Error('no unnamed stream was found by the step before');
      await cancelPick(); await browseAt(14);
      await tapAt(unnamedAt);
      if (!ctx.hasId('water-close')) throw new Error('a plain tap did not open the unnamed stream\'s page');
      if (!words().some((w) => NAMELESS.test(w))) throw new Error('the page is not titled "Unnamed stream · Region N"');
      ctx.flow('tap-text', { TEXT: 'Map' }); await d.sleep(6000);
      shot('8-unnamed-map-tab');
      const head = words().find((w) => NAMELESS.test(w)) ?? '(no title)';
      if (ctx.hasId('corridor-save-cancel')) throw new Error('a plain tap must not open the save window');
      return `plain tap at ${unnamedAt}; Map tab of "${head}"`;
    });
    await ctx.step('a named water\'s Map tab by a plain tap (no pick), to compare', async () => {
      await cancelPick(); await browseAt(14);
      let at = null;
      for (const p of ['50%,48%', '50%,45%', '48%,50%', '52%,47%', '50%,52%']) {
        await tapAt(p);
        if (ctx.hasId('water-close') && words().some((w) => /Mashiter/.test(w))) { at = p; break; }
        if (ctx.hasId('water-close')) { ctx.flow('tap-id', { ID: 'water-close' }); await d.sleep(1500); }
      }
      if (!at) throw new Error('no plain tap opened Mashiter Creek\'s page');
      ctx.flow('tap-text', { TEXT: 'Map' }); await d.sleep(6000);
      shot('9-named-map-tab');
      return `plain tap at ${at}; Map tab of Mashiter Creek`;
    });
    await ctx.step('empty ground: what the tap does', async () => {
      await reset(14);
      let empty = null;
      for (const p of GRID) {
        await tapAt(p);
        if (!windowShown() && !ctx.hasId('water-close') && ctx.hasId('pick-save-card')) { empty = p; shot('5-empty-ground'); break; }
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
      await ctx.step(`the pick, ${name}`, async () => {
        prep(); await d.sleep(3000);
        try {
          await browseAt(12.5);
          await startPick();
          shot(`6-waiting-${name}`);
          for (const p of ['50%,48%', '50%,45%', '48%,50%', '52%,47%']) { await tapAt(p); if (windowShown()) break; }
          await readWait(); shot(`7-window-${name}`);
          await cancelWindow(); await cancelPick();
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
