// (T1563) iPHONE: THE STAMP SUB-LINES, shot from the real screens: Vedder River (steelhead in the trout table, the Salmon head) and
// Shuswap Lake (rainbow trout, the one Shuswap Lake char line), on an in-season day. The day is picked on the Map's calendar (an
// iPhone has no start link): T1563_DATE `YYYY-MM-DD` (default 2027-01-15; a past day is refused). Content sizes T1563_SIZES (default
// large = 1.0, extra-extra-extra-large = 1.353 about 1.3), put back in `finally`.
// Pictures: T1563-ios-<size>-<name>.png.   node app/tools/testbed/run-ios.mjs t1563-stamps-ios
import path from 'node:path';
import { ScreenUnread } from '../lib/dump.mjs';
import { runYaml } from '../lib/ios-flow.mjs';

const DATE = process.env.T1563_DATE ?? '2027-01-15';
// (owner 2026-12-14 A) the Salmon head says its stamp only on a day some salmon may be kept: Vedder salmon is closed on the
// default day (opens Jul 1), so the line must be ABSENT; T1563_SALMON_LINE=present for an open day (e.g. 2027-08-15).
const SALMON_LINE = (process.env.T1563_SALMON_LINE ?? 'absent') === 'present';
const salmonLineOk = (seen) => (seen === SALMON_LINE ? null : `the Salmon head stamp sub-line is ${seen ? '' : 'not '}on the screen; expected ${SALMON_LINE ? 'present' : 'absent'}`);
const SIZES = (process.env.T1563_SIZES ?? 'large,extra-extra-extra-large').split(',');
const NAME = { large: '1.0', 'extra-extra-extra-large': '1.3' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WATERS = [{ q: 'Vedder River', row: 'Show Vedder River,.*' }, { q: 'Shuswap Lake', row: 'Show Shuswap Lake,.*' }];

const yaml = (ctx, tag, body) => runYaml(ctx.dir, `${tag}-${Date.now()}`, `appId: ca.canifishthis.app\n---\n${body}`);
const closeSearch = (ctx) => yaml(ctx, 'close-search', `- runFlow:\n    when: { visible: "Close search" }\n    commands:\n      - tapOn: "Close search"\n`);

export const t1563StampsIos = {
  id: 't1563-stamps-ios', inAll: false, title: 'T1563: the stamp sub-lines on the iPhone, text 1.0 and 1.3',
  async run(ctx) {
    const d = ctx.device;
    const set = (v) => d.simctl(['ui', d.udid(), 'content_size', v]);
    const was = 'large';
    const [Y, M, D] = DATE.split('-').map(Number);
    const has = (re) => d.screenText().some((w) => re.test(w));
    // down the page first, then back up: a row above the screen (the Salmon fold sits above Trout and char on Vedder) is found too
    // (T1563 ios4: a one-way search passed the Salmon fold and never came back)
    // (T1563 ios5) the accessibility tree also lists rows scrolled out of the picture: a line counts only when its whole box
    // sits in the visible list (below the tabs and the land strip, ~335 pt, above the home bar), so the shot shows it
    const seen = (re) => d.nodes().some((n) => (re.test(n.text) || re.test(n.desc)) && n.box.y0 >= 335 && n.box.y1 <= 845);
    const bring = async (re, n = 24) => {
      for (let i = 0; i < n && !seen(re); i++) { ctx.swipe([200, 700], [200, 420], 500); await d.sleep(700); }
      for (let i = 0; i < n + 12 && !seen(re); i++) { ctx.swipe([200, 420], [200, 700], 500); await d.sleep(700); }
      if (!seen(re)) throw new Error(`${re} never came on the screen`);
    };
    const shot = async (size, name) => { await d.sleep(900); const f = path.join(ctx.dir, `T1563-ios-${NAME[size] ?? size}-${name}.png`); d.screenshot(f); return path.basename(f); };
    // the Map's calendar: forward by month to the target, then the day's cell
    const pickDay = async () => {
      await ctx.ios.toMap(ctx); closeSearch(ctx); await d.sleep(1000);
      ctx.flow('tap-id', { ID: 'map-day-pick' }); await d.sleep(1500);   // the strip is map-day; its button opens the calendar
      const now = new Date();
      const ahead = (Y - now.getFullYear()) * 12 + (M - 1 - now.getMonth());
      for (let i = 0; i < ahead; i++) { ctx.flow('tap-text', { TEXT: 'Next month' }); await d.sleep(500); }
      ctx.flow('tap-text', { TEXT: `.*${MONTHS[M - 1]} ${D}.*` }); await d.sleep(1200);
      yaml(ctx, 'close-sheet', `- runFlow:\n    when: { visible: "Done" }\n    commands:\n      - tapOn: "Done"\n`);
      await d.sleep(1000);
    };
    const open = async (w) => {
      for (let i = 1; ; i++) {
        try {
          await ctx.ios.toMap(ctx); closeSearch(ctx); await d.sleep(1200);
          const r = yaml(ctx, 'find', `- tapOn: { id: "search-field" }\n- runFlow:\n    when: { visible: "Clear search text" }\n    commands:\n      - tapOn: "Clear search text"\n- tapOn: { id: "search-field" }\n- inputText: "${w.q}"\n- tapOn: { id: "Search" }\n- waitForAnimationToEnd: { timeout: 4000 }\n`);
          if (!r.ok) throw new Error(`search for ${w.q} failed: ${r.said}`);
          await d.sleep(4000);
          const o = yaml(ctx, 'open', `- tapOn: { text: "${w.row}", index: 0 }\n- waitForAnimationToEnd: { timeout: 4000 }\n- tapOn: { text: "Open ([^s]|s[^p]|sp[^o]|spo[^t]|spot[^ ]).*", index: 0 }\n- waitForAnimationToEnd: { timeout: 4000 }\n`);
          if (!o.ok) throw new Error(`open ${w.q} failed: ${o.said}`);
          await ctx.until(() => d.hasId('water-back'), { ms: 40_000, what: 'the water page (water-back)' });
          break;
        } catch (e) { if (i >= 3) throw e; ctx.finding(`open ${w.q}: try ${i} failed (${String(e.message).slice(0, 80)}); again`); await d.sleep(5000); }
      }
      ctx.flow('tab', { TAB: 'Rules' }); await d.sleep(3000);
    };
    const fold = async (foldRe, contentRe, what) => {
      await bring(foldRe);
      if (!has(contentRe)) { ctx.flow('tap-text', { TEXT: `${foldRe.source.replace(/^\^/, '')}.*` }); await d.sleep(1800); }
      await bring(contentRe);
      if (!has(contentRe)) throw new Error(`${what} would not open`);
    };
    // A simulator that already holds a release opens it first and fetches the newer one behind (T1563 ios1: r-84bc… opened,
    // not the lane's local release): one warm cold start, T1563_WARM_S seconds for the download, then the checks' own starts.
    const WARM_S = Number(process.env.T1563_WARM_S ?? 90);
    if (WARM_S > 0) await ctx.step(`warm start: the newest release downloads (${WARM_S} s)`, async () => {
      await d.net('wifi'); await ctx.ios.coldStart(ctx, { ms: 600_000 }); await d.sleep(WARM_S * 1000); return 'ok';
    });
    try {
      for (const size of SIZES) {
        await ctx.step(`content size ${size}: cold start, then the day ${DATE}`, async () => {
          await d.net('wifi'); set(size); await d.sleep(2500);
          await ctx.ios.coldStart(ctx, { ms: 600_000 });
          await pickDay();
          return 'ok';
        });
        await ctx.step(`size ${NAME[size] ?? size}: Vedder River`, async () => {
          await open(WATERS[0]);
          const out = [];
          await fold(/^Trout and char/, /^Steelhead/, 'Trout and char');
          // at text 1.3 the sub-line sits below the row's first screen (T1563 ios4): bring the line itself
          await bring(/^You need Steelhead/).catch((e) => { throw e instanceof ScreenUnread ? e : new Error('the steelhead stamp sub-line is not on the screen'); });
          out.push(await shot(size, 'vedder-trout'));
          await fold(/^Salmon(?!.*DFO)/, /^Chinook/, 'the Salmon fold');
          { const bad = salmonLineOk(has(/^You need Conservation Surcharge Stamp for salmon/)); if (bad) throw new Error(bad); }
          out.push(await shot(size, 'vedder-salmon'));
          // (T1551) the white sturgeon row's licence line, as the Android scenario shoots it
          await bring(/^White sturgeon/);
          await bring(/^You need White Sturgeon Conservation Licence/).catch((e) => { throw e instanceof ScreenUnread ? e : new Error('the white sturgeon licence line is not on the screen'); });
          out.push(await shot(size, 'vedder-sturgeon'));
          return out.join(', ');
        });
        await ctx.step(`size ${NAME[size] ?? size}: Shuswap Lake`, async () => {
          await open(WATERS[1]);
          await fold(/^Trout and char/, /^Rainbow trout/, 'Trout and char');
          await bring(/^You need Conservation Surcharge Stamp for Shuswap rainbow trout/).catch((e) => { throw e instanceof ScreenUnread ? e : new Error('the rainbow stamp sub-line is not on the screen'); });
          const out = [await shot(size, 'shuswap')];
          await bring(/^You need Conservation Surcharge Stamp for Shuswap Lake char/).catch((e) => { throw e instanceof ScreenUnread ? e : new Error('the Shuswap char stamp sub-line is not on the screen'); });
          out.push(await shot(size, 'shuswap-char'));
          return out.join(', ');
        });
      }
    } finally {
      set(was);
      ctx.finding(`content size put back to ${was}`);
    }
  },
};
