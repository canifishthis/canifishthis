// (T1564, owner pick D) PROOF, ANDROID: on a named water (Mamquam River) and an unnamed stream (Squamish browse map, the plain tap's
// first "Unnamed stream"), the Map tab's download button stands under Layers, the credits "i" has the corner, and each opens on a tap.
// Light, 360 dp. No pictures kept (the shots are the run's own). Not in `all`.
//   TESTBED_AVD=n1_pixel_b TESTBED_PORT=5584 HEAVY_LOCK=$HOME/.claude/heavy-job-4.lock scripts/heavy.sh t1564 40 -- bash app/tools/testbed/session.sh --build -- node app/tools/testbed/run.mjs t1564-proof --no-r2
import { closeWaters, coldStart, openWater, toMap } from './common.mjs';
import { look } from '../lib/screen.mjs';
import { railUnderLayers } from '../lib/rail-under-layers.mjs';

const AT = { lon: -123.103781, lat: 49.760061 };
const NAMELESS = /Unnamed stream · Region \d+/;
const GRID = [];
for (const y of [30, 36, 42, 48, 54, 60]) for (const x of [15, 28, 41, 59, 72, 85]) GRID.push(`${x}%,${y}%`);

export const t1564Proof = {
  id: 't1564-proof', inAll: false, title: 'T1564: the download button under Layers, the "i" alone in the corner, both open on a tap (named, unnamed)',
  async run(ctx) {
    const d = ctx.device;
    const link = (u) => d.sh(`am start -a android.intent.action.VIEW -d '${u}' ${d.APP_ID} >/dev/null`);
    const check = (label) => railUnderLayers(ctx, { label, nodes: () => look(d), tap: (id) => ctx.flow('tap-id', { ID: id }) });
    try {
      await ctx.step('setup: online, light, text 1.0, 360 dp wide', async () => {
        d.sh('cmd uimode night no'); await d.net('wifi'); d.link('full', 'none');
        d.sh('settings put system font_scale 1.0'); d.sh('wm density 480');
        await coldStart(ctx);
        link('canifishthis://testbed/corridor?clear=1'); await d.sleep(1500);
        return 'ok';
      }, { shot: false, stop: true });
      await ctx.step('a named water (Mamquam River): its Map tab', async () => {
        for (let i = 1; ; i++) {
          try { await openWater(ctx, { q: 'Mamquam', row: '.*Mamquam River.*', view: 'map' }); break; }
          catch (e) { if (i >= 3) throw e; await d.sleep(8000); }
        }
        return check('named');
      });
      await ctx.step('an unnamed stream: its Map tab', async () => {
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
        return `${await check('unnamed')}; found at ${found}`;
      });
    } finally {
      d.sh('wm density reset'); d.sh('cmd uimode night no'); d.sh('settings put system font_scale 1.0');
    }
  },
};
