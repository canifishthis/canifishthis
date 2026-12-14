// (T1563) THE STAMP SUB-LINES ON THE PHONE, shot from the real screens: Vedder River (steelhead in the trout table, the Salmon head,
// white sturgeon) and Shuswap Lake (rainbow trout and the one Shuswap Lake char line), on an in-season day (`T1563_DATE`, a link
// `date=`: a past day is refused, today has no trout or salmon fold on the Vedder). Whole screens, the target brought mid-screen;
// `p<scale>-<name>.png`. The font scale is put back in `finally`. Reads this machine's release (`session.sh --local`) when the
// stamps are not on staging yet.
//
//   T1563_DATE=2027-01-15 T1563_SCALE=1.0 node app/tools/testbed/run.mjs t1563-stamps --no-r2
import path from 'node:path';
import { coldStart } from './common.mjs';

const DATE = process.env.T1563_DATE ?? '2027-01-15';
const SCALE = process.env.T1563_SCALE ?? '1.0';
// (owner 2026-12-14 A) the Salmon head says its stamp only on a day some salmon may be kept: Vedder salmon is closed on the
// default day (opens Jul 1), so the line must be ABSENT; T1563_SALMON_LINE=present for an open day (e.g. 2027-08-15).
const SALMON_LINE = (process.env.T1563_SALMON_LINE ?? 'absent') === 'present';
const salmonLineOk = (seen) => (seen === SALMON_LINE ? null : `the Salmon head stamp sub-line is ${seen ? '' : 'not '}on the screen; expected ${SALMON_LINE ? 'present' : 'absent'}`);
const HOST = process.env.T1563_HOST ?? 'staging.canifishthis.ca';
const WATERS = [
  { id: 'vedder', q: 'Vedder River', regs: 'gnis:3062' },
  { id: 'shuswap', q: 'Shuswap Lake', regs: 'wbk:329518145' },
];

export const t1563Stamps = {
  id: 't1563-stamps', inAll: false, title: 'T1563: the stamp sub-lines on the phone',
  async run(ctx) {
    const d = ctx.device;
    const base = d.sh('settings get system font_scale').trim();
    const has = (re) => d.screenText().some((w) => re.test(w));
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
        try { ctx.flow('tap-text', { TEXT: `${foldRe.source.replace(/^\^/, '')}.*` }); } catch (e) {
          // Maestro matches a node's whole merged label; the row's own text node (uiautomator) is tapped at its centre instead
          // only a node inside the visible list (below the tabs and private-land strip, above the nav bar): uiautomator also lists a
          // row scrolled up under the header, and its centre is then the date row (pixel13 tapped "Salmon closed" at y 513)
          const inView = () => d.screenNodes().find((x) => foldRe.test(x.text) && x.cy > 950 && x.cy < 2200);
          let n = inView();
          for (let i = 0; !n && i < 4; i++) { d.sh('input swipe 540 1200 540 1700 300'); await d.sleep(800); n = inView(); }
          if (!n) throw e;
          ctx.finding(`${what}: Maestro could not match ${foldRe}; tapped "${n.text.slice(0, 40)}" at ${n.cx},${n.cy}`);
          d.tapAt(n.cx, n.cy);
        }
        await d.sleep(1800);
        for (let i = 0; i < 8; i++) {
          if (has(contentRe)) return;
          d.sh('input swipe 540 1900 540 1100 400'); await d.sleep(700);
        }
      }
      throw new Error(`${what} would not open`);
    };
    const shot = (name) => { const f = path.join(ctx.dir, `p${SCALE}-${name}.png`); d.screenshot(f); return path.basename(f); };
    const open = async (w) => {
      d.sh(`am start -a android.intent.action.VIEW -d 'https://${HOST}/?regs=${w.regs}&date=${DATE}&tab=keep' ${d.APP_ID} >/dev/null`);
      for (let t = 0; t < 60 && !has(/^Gear$/); t++) await d.sleep(1000);
      if (!has(/^Gear$/)) throw new Error(`the Rules page of ${w.q} never came`);
      await d.sleep(3000);
      try { ctx.flow('tap-text', { TEXT: 'Keep' }); } catch { /* the link already opens the Keep tab */ } await d.sleep(2500);
    };
    try {
      await ctx.step(`font scale ${SCALE}: cold start`, async () => {
        await d.net('wifi'); d.sh(`settings put system font_scale ${SCALE}`); await d.sleep(2000);
        await coldStart(ctx);
        // A fresh install opens on the release it carries and takes this machine's newer one in the background: wait until the
        // log says it was opened (a fresh start then reads it), or give up after two minutes (the shots then show the old data).
        const REL = process.env.T1563_RELEASE;
        if (REL) {
          for (let i = 0; i < 40 && !d.sh(`logcat -d | grep -c 'opened ${REL}' || true`).trim().match(/^[1-9]/); i++) await d.sleep(3000);
          d.sh(`am force-stop ${d.APP_ID}`); await d.sleep(2000);
        }
      }, { shot: false, stop: true });
      await ctx.step('Vedder River', async () => {
        await open(WATERS[0]);
        const out = [];
        await openFold(/^Trout and char/, /^Steelhead/, 'Trout and char');
        await bring(/^Steelhead/); out.push(shot('trout'));
        if (!has(/^You need Steelhead/)) throw new Error('the steelhead stamp sub-line is not on the screen');
        await openFold(/^Salmon(?!.*DFO)/, /^Chinook/, 'the Salmon fold');
        await bring(/^Chinook/); out.push(shot('salmon-head'));
        { const bad = salmonLineOk(has(/^You need Conservation Surcharge Stamp for salmon/)); if (bad) throw new Error(bad); }
        if (!(await bring(/^White sturgeon/))) throw new Error('the white sturgeon row never came');
        out.push(shot('sturgeon'));
        return out.join(', ');
      }, { shot: false });
      await ctx.step('Shuswap Lake', async () => {
        await open(WATERS[1]);
        await openFold(/^Trout and char/, /^Rainbow trout/, 'Trout and char');
        await bring(/^Rainbow trout/);
        const out = [shot('shuswap')];
        if (!has(/^You need Conservation Surcharge Stamp for Shuswap rainbow trout/)) throw new Error('the rainbow stamp sub-line is not on the screen');
        await bring(/^Dolly Varden/); out.push(shot('shuswap-char'));
        return out.join(', ');
      }, { shot: false });
    } finally {
      d.sh('settings put system font_scale 1.0');
      ctx.finding(`font scale put back to 1.0 (it was ${base} when this began)`);
    }
  },
};
