// (PR 873, T1552 + T1551) THE REGULATIONS KEEP TAB ON THE PHONE, shot: Vedder River's trout table with the "How to tell a hatchery
// fish" link (T1552) and the White sturgeon licence line (T1551, looks A and D via the test-bed link
// `canifishthis://testbed/stamp?look=A|D`), each at font scale 1.0 and 1.3. The font scale is put back in `finally`.
//
//   LA_TAG=before|after  LA_SCALES=1.0,1.3  LA_WHAT=hatch,stamp  node app/tools/testbed/run.mjs lane-a-regs
// Pictures: `LA-<tag>-<what>-<scale>.png` in the report dir. Not in `all`.
import path from 'node:path';
import { coldStart, openWater } from './common.mjs';

const TAG = process.env.LA_TAG ?? 'run';
const SCALES = (process.env.LA_SCALES ?? '1.0,1.3').split(',');
const WHAT = (process.env.LA_WHAT ?? 'hatch,stamp').split(',');
const Q = process.env.LA_Q ?? 'Vedder River';
const ROW = process.env.LA_ROW ?? 'Stream · Region 2.*';

export const laneARegs = {
  id: 'lane-a-regs', inAll: false, title: 'PR 873: the hatchery link and the sturgeon licence line on the phone, text 1.0 and 1.3',
  async run(ctx) {
    const d = ctx.device;
    const base = d.sh('settings get system font_scale').trim();
    const shot = (name) => { const f = path.join(ctx.dir, `LA-${TAG}-${name}.png`); d.screenshot(f); return path.basename(f); };
    const has = (re) => d.screenText().some((w) => re.test(w));
    /** swipe the page up until `re` is on the screen (at most `n` swipes), then a small nudge so it sits mid-screen */
    const bring = async (re, n = 10) => {
      for (let i = 0; i < n && !has(re); i++) { d.sh('input swipe 540 1900 540 1000 400'); await d.sleep(700); }
      if (!has(re)) throw new Error(`${re} never came on the screen`);
      d.sh('input swipe 540 1500 540 1300 300'); await d.sleep(700);
    };
    const open = async () => {
      // the Mac is loaded: a step that fails on a slow screen read is tried again, from the map
      for (let i = 1; ; i++) {
        try { await openWater(ctx, { q: Q, row: ROW, view: 'regs' }); break; }
        catch (e) { if (i >= 3) throw e; ctx.finding(`open ${Q}: try ${i} failed (${String(e.message).slice(0, 80)}); again`); await d.sleep(4000); }
      }
      await d.sleep(3000);
    };
    try {
      for (const sc of SCALES) {
        await ctx.step(`font scale ${sc}: cold start`, async () => {
          await d.net('wifi'); d.sh(`settings put system font_scale ${sc}`); await d.sleep(2000);
          await coldStart(ctx);
        }, { shot: false, stop: true });
        for (const look of (WHAT.includes('stamp') ? ['A', 'D'] : ['A'])) {
          await ctx.step(`scale ${sc}, look ${look}: ${Q}`, async () => {
            if (look !== 'A') { d.sh(`am start -a android.intent.action.VIEW -d 'canifishthis://testbed/stamp?look=${look}' ${d.APP_ID} >/dev/null`); await d.sleep(2500); }
            await open();
            const out = [];
            if (look === 'A' && WHAT.includes('hatch')) {
              ctx.flow('tap-text', { TEXT: 'Trout and char.*' }); await d.sleep(1800);
              await bring(/How to tell a hatchery fish/);
              out.push(shot(`hatch-${sc}`));
            }
            if (WHAT.includes('stamp')) {
              await bring(/You need White Sturgeon Conservation Licence/ , 14).catch(async () => bring(/White sturgeon/, 14));
              out.push(shot(`stamp${look}-${sc}`));
            }
            return out.join(', ');
          }, { shot: false });
        }
      }
    } finally {
      d.sh('settings put system font_scale 1.0');
      ctx.finding(`font scale put back to 1.0 (it was ${base} when this began)`);
    }
  },
};
