// (T1563 PROPOSAL) THE STAMP LINES ON THE PHONE, shot from the real screens: Vedder River (steelhead, Salmon card, white sturgeon) and
// Shuswap Lake (rainbow trout), each look A-D (the test-bed flags stampsA|stampsB|stampsC; none = D, today). Whole screens, the target
// brought mid-screen; `p<scale>-<look>-<name>.png`. The font scale is put back in `finally`.
//
//   T1563_LOOKS=A,B,C,D T1563_SCALE=1.0 node app/tools/testbed/run.mjs t1563-stamps --no-r2
import path from 'node:path';
import { coldStart } from './common.mjs';

const LOOKS = (process.env.T1563_LOOKS ?? 'A,B,C,D').split(',');
const SCALE = process.env.T1563_SCALE ?? '1.0';
const HOST = process.env.T1563_HOST ?? 'staging.canifishthis.ca';
const WATERS = [
  { id: 'vedder', q: 'Vedder River', regs: 'gnis:3062' },
  { id: 'shuswap', q: 'Shuswap Lake', regs: 'wbk:329518145' },
];

export const t1563Stamps = {
  id: 't1563-stamps', inAll: false, title: 'T1563: the stamp lines, looks A-D, on the phone',
  async run(ctx) {
    const d = ctx.device;
    const base = d.sh('settings get system font_scale').trim();
    const has = (re) => d.screenText().some((w) => re.test(w));
    const flag = async (look) => {
      for (const k of ['A', 'B', 'C']) {
        for (let t = 0; t < 4; t++) {
          try { d.sh(`am start -a android.intent.action.VIEW -d 'canifishthis://testbed/flag?name=stamps${k}&on=${look === k ? 1 : 0}' ${d.APP_ID} >/dev/null`); break; }
          catch { await d.sleep(3000); }
        }
      }
    };
    /** swipe the page (down, then up) until `re` is on the screen, then sit it a little higher; returns whether it came */
    const bring = async (re, { n = 14, firstUp = false } = {}) => {
      for (let i = 0; i < n && !has(re); i++) {
        const down = (i < n / 2) !== firstUp;
        d.sh(down ? 'input swipe 540 1900 540 1000 400' : 'input swipe 540 1000 540 1900 400'); await d.sleep(700);
      }
      if (!has(re)) return false;
      d.sh('input swipe 540 1500 540 1150 300'); await d.sleep(800);
      return has(re);
    };
    /** a fold left open or shut by an earlier look: press it, and if its content is not found shut now, press again */
    const openFold = async (foldRe, contentRe, what) => {
      for (let round = 0; round < 2; round++) {
        if (!(await bring(foldRe, { firstUp: round > 0 }))) throw new Error(`${what}: its row never came`);
        ctx.flow('tap-text', { TEXT: `${foldRe.source.replace(/^\^/, '')}.*` }); await d.sleep(1800);
        for (let i = 0; i < 8; i++) {
          if (has(contentRe)) return;
          d.sh('input swipe 540 1900 540 1100 400'); await d.sleep(700);
        }
      }
      throw new Error(`${what} would not open`);
    };
    const shot = (name, look) => { const f = path.join(ctx.dir, `p${SCALE}-${look}-${name}.png`); d.screenshot(f); return path.basename(f); };
    const open = async (w) => {
      d.sh(`am start -a android.intent.action.VIEW -d 'https://${HOST}/?regs=${w.regs}&tab=keep' ${d.APP_ID} >/dev/null`);
      for (let t = 0; t < 60 && !has(/^Gear$/); t++) await d.sleep(1000);
      if (!has(/^Gear$/)) throw new Error(`the Rules page of ${w.q} never came`);
      await d.sleep(3000);
      ctx.flow('tap-text', { TEXT: 'Keep' }); await d.sleep(2500);
    };
    try {
      await ctx.step(`font scale ${SCALE}: cold start`, async () => {
        await d.net('wifi'); d.sh(`settings put system font_scale ${SCALE}`); await d.sleep(2000);
        await coldStart(ctx);
      }, { shot: false, stop: true });
      for (const look of LOOKS) {
        await ctx.step(`look ${look}: Vedder River`, async () => {
          await flag(look); await d.sleep(1500);
          await open(WATERS[0]);
          const out = [];
          if (!(await bring(/^White sturgeon/))) throw new Error('the white sturgeon row never came');
          out.push(shot('sturgeon', look));
          await openFold(/^Trout and char/, /^Steelhead/, 'Trout and char');
          await bring(/^Steelhead/); out.push(shot('trout', look));
          if (look === 'B') { await bring(/You need Steelhead/); out.push(shot('trout-line', look)); }
          await openFold(/^Salmon(?!.*DFO)/, /^Chinook/, 'the Salmon fold');
          await bring(/^Chinook/); out.push(shot('salmon-head', look));
          await bring(/^Salmon fishing in daylight|SOURCE \(DFO\)/i); out.push(shot('salmon-tail', look));
          return out.join(', ');
        }, { shot: false });
        await ctx.step(`look ${look}: Shuswap Lake`, async () => {
          await open(WATERS[1]);
          await openFold(/^Trout and char/, /^Rainbow trout/, 'Trout and char');
          await bring(/^Rainbow trout/);
          return shot('shuswap', look);
        }, { shot: false });
      }
    } finally {
      d.sh('settings put system font_scale 1.0');
      ctx.finding(`font scale put back to 1.0 (it was ${base} when this began)`);
    }
  },
};
