// (T1418 PROPOSAL MOCK, never merged) the water Rules tab's fixed header in Today and the looks A, B, C
// (`regs/rulesHeaderMock.ts`), at the largest text size (font scale 2.0, display size large) and at the default size,
// Coquitlam River. Sizes put back in `finally`.
//   node app/tools/testbed/run.mjs rules-header      (RULESHEADER_SIZES=large,default)
import path from 'node:path';
import { coldStart, closeWaters, openWater, toMap } from './common.mjs';

const Q = 'Coquitlam River', ROW = '.* · Region 2 · MU 2-8.*';
export const rulesHeader = {
  id: 'rules-header', inAll: false, title: 'T1418 mock: the water Rules tab header looks, largest and default text',
  async run(ctx) {
    const d = ctx.device;
    const sizes = (process.env.RULESHEADER_SIZES ?? 'large,default').split(',');
    const base = { font: d.sh('settings get system font_scale').trim(), density: (/Override density: (\d+)/.exec(d.sh('wm density')) ?? [])[1] ?? null,
                   physical: (/Physical density: (\d+)/.exec(d.sh('wm density')) ?? [])[1] };
    const restore = () => {
      d.sh(`settings put system font_scale ${base.font && base.font !== 'null' ? base.font : '1.0'}`);
      d.sh(base.density && base.density !== base.physical ? `wm density ${base.density}` : 'wm density reset');
    };
    const link = (q) => d.sh(`am start -a android.intent.action.VIEW -d 'canifishthis://testbed/rulesheader?${q}' ${d.APP_ID} >/dev/null`);
    try {
      for (const size of sizes) {
        await ctx.step(`${size}: set the size, cold start, open ${Q} on its Rules tab`, async () => {
          await d.net('wifi'); d.link('full', 'none');
          const phys = Number(base.physical ?? /(\d+)\s*$/.exec(d.sh('wm density').trim().split('\n')[0])[1]);
          if (size === 'large') { d.sh('settings put system font_scale 2.0'); d.sh(`wm density ${Math.round(phys * 1.1)}`); }
          else { d.sh('settings put system font_scale 1.0'); d.sh('wm density reset'); }
          await d.sleep(2500);
          await coldStart(ctx); await closeWaters(ctx); await toMap(ctx);
          await openWater(ctx, { q: Q, row: ROW, view: 'regs' });
          await d.sleep(5000);
          return size;
        }, { shot: false, stop: true });
        for (const L of ['today', 'A', 'B', 'C']) {
          await ctx.step(`${size}: look ${L}`, async () => {
            link(`look=${L}`); await d.sleep(3000);
            // the page's top, as it opens: three flings up (a look switch keeps the scroll)
            for (let i = 0; i < 3; i++) { d.sh('input swipe 540 900 540 2000 200'); await d.sleep(500); }
            await d.sleep(2000);
            d.screenshot(path.join(ctx.dir, `rh-${size}-${L}.png`));
            // the reader scrolls into the rules: what stays fixed, and how much of the screen the rules get
            d.sh('input swipe 540 1700 540 1100 600'); await d.sleep(1800);
            d.screenshot(path.join(ctx.dir, `rh-${size}-${L}-down.png`));
            d.sh('input swipe 540 900 540 2000 300'); await d.sleep(400); d.sh('input swipe 540 900 540 2000 300'); await d.sleep(1200);
            return L;
          }, { shot: false });
        }
        link('look=today'); await d.sleep(1500);
      }
    } finally { restore(); ctx.finding('font scale and display size put back'); }
  },
};
