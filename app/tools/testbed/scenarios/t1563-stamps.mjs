// (T1563 PROPOSAL) THE STAMP LINES ON THE PHONE, shot from the real screens: Vedder River (steelhead, Salmon card, white sturgeon) and
// Shuswap Lake (rainbow trout), each look A-D (the test-bed flags stampsA|B|C; none = D, today). Pictures are whole screens with the
// anchor row placed high; `p<scale>-<look>-<name>.png` + `.json` (the anchor's top, for the crop). The font scale is put back in `finally`.
//
//   T1563_LOOKS=A,B,C,D T1563_SCALE=1.0 node app/tools/testbed/run.mjs t1563-stamps --no-r2
import fs from 'node:fs';
import path from 'node:path';
import { coldStart, openWater } from './common.mjs';

const LOOKS = (process.env.T1563_LOOKS ?? 'A,B,C,D').split(',');
const SCALE = process.env.T1563_SCALE ?? '1.0';
const WATERS = [
  { id: 'vedder', q: 'Vedder River', row: process.env.T1563_ROW_V ?? 'Stream · Region 2.*' },
  { id: 'shuswap', q: 'Shuswap Lake', row: process.env.T1563_ROW_S ?? 'Lake · Region 3.*' },
];

export const t1563Stamps = {
  id: 't1563-stamps', inAll: false, title: 'T1563: the stamp lines, looks A-D, on the phone',
  async run(ctx) {
    const d = ctx.device;
    const base = d.sh('settings get system font_scale').trim();
    const find = (re) => d.screenNodes().find((n) => re.test(n.text)) ?? null;
    const flag = (look) => {
      for (const k of ['A', 'B', 'C']) {
        d.sh(`am start -a android.intent.action.VIEW -d 'canifishthis://testbed/flag?name=stamps${k}&on=${look === k ? 1 : 0}' ${d.APP_ID} >/dev/null`);
      }
    };
    /** swipe until `re` is on the screen, then put its top at `y`; returns the node */
    const place = async (re, y, tries = 16) => {
      let n = null;
      for (let i = 0; i < tries; i++) {
        n = find(re);
        if (n && n.y1 > 380 && n.y1 < 2000) break;
        d.sh('input swipe 540 1900 540 1000 400'); await d.sleep(700);
      }
      for (let k = 0; k < 3; k++) {
        n = find(re);
        if (!n) throw new Error(`${re} never came on the screen`);
        const delta = n.y1 - y;
        if (Math.abs(delta) < 40) break;
        d.sh(`input swipe 540 1300 540 ${1300 - delta} 900`); await d.sleep(900);
      }
      n = find(re);
      if (!n) throw new Error(`${re} lost`);
      return n;
    };
    const shot = (name, look, n) => {
      const f = path.join(ctx.dir, `p${SCALE}-${look}-${name}.png`);
      d.screenshot(f);
      fs.writeFileSync(f.replace(/\.png$/, '.json'), JSON.stringify({ anchor: n.y1 }));
      return path.basename(f);
    };
    const open = async (w) => {
      for (let i = 1; ; i++) {
        try { await openWater(ctx, { q: w.q, row: w.row, view: 'regs' }); break; }
        catch (e) { if (i >= 3) throw e; ctx.finding(`open ${w.q}: try ${i} failed; again`); await d.sleep(4000); }
      }
      await d.sleep(3500);
    };
    try {
      await ctx.step(`font scale ${SCALE}: cold start`, async () => {
        await d.net('wifi'); d.sh(`settings put system font_scale ${SCALE}`); await d.sleep(2000);
        await coldStart(ctx);
      }, { shot: false, stop: true });
      for (const look of LOOKS) {
        await ctx.step(`look ${look}: Vedder River`, async () => {
          flag(look); await d.sleep(1500);
          await open(WATERS[0]);
          const out = [];
          ctx.flow('tap-text', { TEXT: 'Trout and char.*' }); await d.sleep(1800);
          out.push(shot('trout', look, await place(/^Steelhead/, 520)));
          // the Salmon fold is above: scroll up to it, open it
          for (let i = 0; i < 8 && !find(/^Salmon$|^Salmon\b.*(closed|check|a day|open)/i); i++) { d.sh('input swipe 540 1000 540 1900 400'); await d.sleep(600); }
          ctx.flow('tap-text', { TEXT: 'Salmon.*' }); await d.sleep(2000);
          out.push(shot('salmon-head', look, await place(/^Chinook/, 1000)));
          out.push(shot('salmon-tail', look, await place(/^Salmon fishing in daylight|^Source \(DFO\)|^SOURCE \(DFO\)/i, 1000)));
          out.push(shot('sturgeon', look, await place(/^White sturgeon/, 520)));
          return out.join(', ');
        }, { shot: false });
        await ctx.step(`look ${look}: Shuswap Lake`, async () => {
          await open(WATERS[1]);
          ctx.flow('tap-text', { TEXT: 'Trout and char.*' }); await d.sleep(1800);
          return shot('shuswap', look, await place(/^Rainbow trout/, 520));
        }, { shot: false });
      }
    } finally {
      d.sh('settings put system font_scale 1.0');
      ctx.finding(`font scale put back to 1.0 (it was ${base} when this began)`);
    }
  },
};
