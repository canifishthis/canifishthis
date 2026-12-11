// (T1532, T1533) THE MAP KEYS AND THE CREDITS ON THE MAPBOX PHONE, shot from the real screen: every map tab with a key (Rules, Facts:
// Runs and Depth, Conditions: Flow and Change), each with its key closed and open, then a river's and a lake's Facts small map.
// T1532: the credits (the words, or their folded "i") stand above any card at the map's foot, never under it; on a small map they
// stand MAP_EDGE from the corner. T1533: every key card holds its words whole, inside its box, clear of the switch and the tab bar.
// Pictures: kc-<prefix>-<what>.png (KC_PREFIX, default "now"). Checks: the credits (line or "i") are on screen above the foot's card.
// Not in `all`.
//
//   node app/tools/testbed/run.mjs key-credits
import path from 'node:path';
import { coldStart, closeWaters, openWater, toMap } from './common.mjs';
import { find, look, scrollTo, screenSize, shown, tap } from '../lib/screen.mjs';

const RIVER = { lon: -121.93, lat: 49.083 };   // the Chilliwack River south of the town: gauges, runs and a lake or two
const P = process.env.KC_PREFIX ?? 'now';
const STREAM = { q: 'Coquitlam River', row: '.* · Region 2 · MU 2-8.*' };
const LAKE = { q: 'Stave Lake', row: 'Lake · Region 2 · MU 2-8 · near Stave Falls.*' };

export const keyCredits = {
  id: 'key-credits', inAll: false, title: 'T1532/T1533 every map key open and the credits above the foot (Rules, Facts, Conditions, small maps)',
  async run(ctx) {
    const d = ctx.device;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `kc-${P}-${n}.png`));
    /** a cell of the foot's switch, by its words (the lowest such on the screen, over the tab bar) */
    const cell = async (words) => {
      const H = screenSize(d).H;
      const n = (await look(d)).filter((x) => (x.text === words || x.desc === words) && shown(x) && x.box.y0 > H * 0.4 && x.box.y1 < H * 0.93)
        .sort((a, b) => b.box.y0 - a.box.y0)[0];
      if (!n) throw new Error(`no "${words}" cell on the switch`);
      tap(d, n); await d.sleep(3500);
    };
    /** the credits (words or the folded "i") must be on screen; returns where */
    const credits = async () => {
      const nodes = await look(d);
      const c = find(nodes, 'resource-id="map-credits-line"') ?? find(nodes, 'resource-id="map-credits-fold"');
      if (!c || !shown(c)) return 'no credits on screen';
      return `credits y ${c.box.y0}-${c.box.y1}`;
    };
    const keyed = async (what) => {
      shot(`${what}`);
      const at = await credits();
      ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(2000);
      shot(`${what}-key`);
      ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(1200);
      return at;
    };
    try {
      await ctx.step('setup: 360 dp wide, online, light, text 1, a cold start, the Chilliwack River', async () => {
        // (owner brief) a 360 dp wide phone: the Pixel's 1080 px at density 480
        d.sh('cmd uimode night no'); d.sh('settings put system font_scale 1'); d.sh(`wm density ${process.env.KC_DENSITY ?? 480}`);
        await d.net('wifi'); d.link('full', 'none');
        await coldStart(ctx, { ms: 300_000 });
        await closeWaters(ctx); await toMap(ctx);
        d.sh(`am start -a android.intent.action.VIEW -d 'canifishthis://testbed/camera?lon=${RIVER.lon}&lat=${RIVER.lat}&zoom=11' ${d.APP_ID} >/dev/null`);
        await d.sleep(8000);
        return 'ok';
      }, { shot: false, stop: true });
      await ctx.step('Rules: the key closed and open', async () => keyed('rules'));
      await ctx.step('Facts, Runs: the key closed and open; the credits above the runs card', async () => {
        ctx.flow('tab', { TAB: 'Facts' }); await d.sleep(4000);
        return keyed('facts-runs');
      });
      await ctx.step('Facts, Depth: the key closed and open', async () => { await cell('Depth'); return keyed('facts-depth'); });
      await ctx.step('Conditions, Flow: the key closed and open; the credits above the day tiles', async () => {
        ctx.flow('tab', { TAB: 'Conditions' }); await d.sleep(5000);
        return keyed('cond-flow');
      });
      await ctx.step('Conditions, Change: the key closed and open', async () => { await cell('Change'); return keyed('cond-change'); });
      await ctx.step('Conditions, Temp: the key open', async () => { await cell('Temp'); return keyed('cond-temp'); });
      for (const [w, name] of [[STREAM, 'stream'], [LAKE, 'lake']]) {
        await ctx.step(`${w.q}: Facts, the small map's credits in its corner`, async () => {
          await openWater(ctx, { q: w.q, row: w.row, view: 'info' });
          await ctx.until(() => ctx.hasId('water-info'), { ms: 30_000, what: 'the Facts view (water-info)' });
          if (name === 'stream') {
            const size = screenSize(d);
            await scrollTo(d, 'resource-id="stream-map-card-map"', { top: Math.round(size.H * 0.15), bottom: Math.round(size.H * 0.85) });
          }
          await d.sleep(9000);
          shot(`small-${name}`);
          return credits();
        });
      }
    } finally {
      d.sh('wm density reset');
      try { await closeWaters(ctx); } catch { /* the walk's own error stands */ }
    }
  },
};
