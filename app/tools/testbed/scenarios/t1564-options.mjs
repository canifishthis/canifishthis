// (T1564, a 34d proposal) WHERE THE DOWNLOAD RAIL STANDS AGAINST THE FOLDED CREDITS "i" on a water page's Map tab: one build, the four looks
// switched by the test-bed link `testbed/flag?name=railPlace&on=1&v=today|A|B|C`. A named water (Mamquam River) and an unnamed stream
// (the plain tap's first "Unnamed stream" on the Squamish browse map), 360 dp, light, text 1.0, the "i" folded. Pictures:
// T1564-<named|unnamed>-<today|A|B|C>.png. Not in `all`.
//   HEAVY_LOCK=... scripts/heavy.sh t1564 30 -- bash app/tools/testbed/session.sh --build -- node app/tools/testbed/run.mjs t1564-options --no-r2
import path from 'node:path';
import { closeWaters, coldStart, openWater, toMap } from './common.mjs';

const AT = { lon: -123.103781, lat: 49.760061 };
const NAMELESS = /Unnamed stream · Region \d+/;
const GRID = [];
for (const y of [30, 36, 42, 48, 54, 60]) for (const x of [15, 28, 41, 59, 72, 85]) GRID.push(`${x}%,${y}%`);
const LOOKS = (process.env.T1564_LOOKS ?? 'today,A,B,C,D').split(',');

export const t1564Options = {
  id: 't1564-options', inAll: false, title: 'T1564: the download rail against the credits "i": today, A, B, C on a named water and an unnamed stream',
  async run(ctx) {
    const d = ctx.device;
    const link = (u) => d.sh(`am start -a android.intent.action.VIEW -d '${u}' ${d.APP_ID} >/dev/null`);
    const look = async (v) => { link(`canifishthis://testbed/flag?name=railPlace&on=1&v=${v}`); await d.sleep(2500); };
    const folded = async () => { await ctx.until(() => ctx.hasId('map-credits-fold'), { ms: 30_000, what: 'the folded "i"' }); await d.sleep(1500); };
    const rail = () => ctx.until(() => ctx.hasId('satellite-home-rail'), { ms: 40_000, what: 'the download rail' });
    const shots = async (kind) => {
      await rail(); await d.sleep(2000);
      for (const v of LOOKS) {
        await look(v); await folded();
        d.screenshot(path.join(ctx.dir, `T1564-${kind}-${v}.png`));
      }
      await look('today');
    };
    try {
      await ctx.step('setup: online, light, text 1.0, 360 dp wide', async () => {
        d.sh('cmd uimode night no'); await d.net('wifi'); d.link('full', 'none');
        d.sh('settings put system font_scale 1.0'); d.sh('wm density 480');
        await coldStart(ctx);
        link('canifishthis://testbed/corridor?clear=1'); await d.sleep(1500);
        return 'ok';
      }, { shot: false, stop: true });
      await ctx.step('a named water (Mamquam River): its Map tab, four looks', async () => {
        for (let i = 1; ; i++) {
          try { await openWater(ctx, { q: 'Mamquam', row: '.*Mamquam River.*', view: 'map' }); break; }
          catch (e) { if (i >= 3) throw e; await d.sleep(8000); }
        }
        await shots('named');
        return 'ok';
      });
      await ctx.step('an unnamed stream: its Map tab, four looks', async () => {
        await closeWaters(ctx); await toMap(ctx);
        link(`canifishthis://testbed/camera?lon=${AT.lon}&lat=${AT.lat}&zoom=14`); await d.sleep(9000);
        let found = null;
        for (const p of GRID) {
          ctx.flow('tap-point', { POINT: p }); await d.sleep(4500);
          if (ctx.hasId('water-close')) {
            if (d.screenText().some((w) => NAMELESS.test(w))) { found = p; break; }
            ctx.flow('tap-id', { ID: 'water-close' }); await d.sleep(1500);
          }
        }
        if (!found) throw new Error('no unnamed stream found');
        ctx.flow('tap-text', { TEXT: 'Map' }); await d.sleep(6000);
        await shots('unnamed');
        return `unnamed at ${found}`;
      });
    } finally {
      d.sh('wm density reset'); d.sh('cmd uimode night no'); d.sh('settings put system font_scale 1.0');
    }
  },
};
