// (T1418) THE KEY SCREENS AT THE PHONE'S LARGEST TEXT SIZE, shot and read. Android font scale at its top (2.0) and
// display size "large" (density x1.1) are set for the walk and PUT BACK in `finally` (the kept emulator is shared:
// the next lane must find the default size). Each screen is opened as a reader would, one picture (`T1418-<tag>-<n>-<name>.png`)
// and a read of the screen's nodes: a word run off the screen's side, or a short text given less width than its
// characters need at its own size (`cutShort`), or a one-line label squeezed (`squeezed`), on the whole screen but the status and navigation bars, FAILS the step, so a
// later change cannot break a screen unseen. The 44 px press target is NOT read here (a pressable's drawn box is smaller than its
// hit area where it has a hit slop): `tools/a11y-walk.mjs` checks it.
//
//   node app/tools/testbed/run.mjs largest-text      (LARGEST_TAG=before|after names the pictures; LARGEST_FONT=2.0,
//                                                     LARGEST_DENSITY=1.1 the sizes; LARGEST_ONLY=map,search narrows)
// Not in `all`: it changes the device's text size, so it runs on its own, in its own heavy batch.
import path from 'node:path';
import { coldStart, closeWaters, openWater, toMap } from './common.mjs';
import { cutShort, find, look, scrollTo, shown, squeezed, tap } from '../lib/screen.mjs';

const TAG = process.env.LARGEST_TAG ?? 'run';
const FONT = process.env.LARGEST_FONT ?? '2.0';
const DENSITY = Number(process.env.LARGEST_DENSITY ?? '1.1');
const ONLY = process.env.LARGEST_ONLY ? process.env.LARGEST_ONLY.split(',') : null;
// Words the owner has answered and a follow-up PR will fix (ticket T1418 ## Owner): seen, not failed, until that PR lands
// (it then empties this list). Empty since the Map tab's layout C (owner 2026-12-06): ▼ / ▲ stacked, their words whole.
const KNOWN_OPEN = [];
const Q = process.env.LARGEST_Q ?? 'Coquitlam River';
const ROW = process.env.LARGEST_ROW ?? '.* · Region 2 · MU 2-8.*';

export const largestText = {
  id: 'largest-text',
  inAll: false,
  title: 'T1418: the key screens at the largest text size (font scale max, display size large)',
  async run(ctx) {
    const d = ctx.device;
    let n = 0;
    const base = { font: d.sh('settings get system font_scale').trim(), density: (/Override density: (\d+)/.exec(d.sh('wm density')) ?? [])[1] ?? null,
                   physical: (/Physical density: (\d+)/.exec(d.sh('wm density')) ?? [])[1] };
    const problems = [];
    const density = () => (/Override density: (\d+)/.exec(d.sh('wm density')) ?? /Physical density: (\d+)/.exec(d.sh('wm density')))[1];
    /** one picture and the read of the screen: a word run off the screen's side, or a one-line label given less width than its
     *  words need (not a node cut by the scroll edge). Recorded here; the step fails after ITS pictures are all taken. */
    const seen = async (name) => {
      const file = path.join(ctx.dir, `T1418-${TAG}-${String(++n).padStart(2, '0')}-${name}.png`);
      d.screenshot(file);
      let ns;
      // (T1451) a screen that moves by design (Help's spinning "Checking" example) is read through Maestro
      try { ns = await look(d, { busyOk: true }); } catch (e) { problems.push(`${name}: the screen could not be read (${e.message.slice(0, 200)})`); return path.basename(file); }
      const [W, H] = d.sh('wm size').match(/(\d+)x(\d+)/).slice(1).map(Number);
      // only the system bars are left out (24 dp each: the status bar above, the gesture bar below); the app's own top bar and tab bar are read
      const dp = Number(density()) / 160;
      const bars = { top: Math.round(24 * dp), bottom: H - Math.round(24 * dp) };
      // a node the scroll cut to a sliver at the foot (or head) of the content reads as squeezed: left out when it touches the bars' edge and is under a line high
      const clipped = (x) => (x.box.y1 >= bars.bottom - 2 || x.box.y0 <= bars.top + 2) && x.box.y1 - x.box.y0 < 12 * 1.3 * dp * 1.1;
      const bad = [];
      // the scale bar's label: its font is known (12 sp at the OS font scale, not capped), so its width is held to its characters at that size
      const sc = ns.find((x) => x.desc === 'scale');
      for (const x of sc ? ns.filter((y) => y.text && shown(y) && y.box.x0 >= sc.box.x0 - 1 && y.box.x1 <= sc.box.x1 + 1 && y.box.y0 >= sc.box.y0 - 1 && y.box.y1 <= sc.box.y1 + 1) : []) {
        if (cutShort(x, { fontPx: 12 * Number(FONT) * dp })) bad.push(`the scale label "${x.text}" is cut short (${x.box.x1 - x.box.x0} px)`);
      }
      for (const x of ns) {
        if (!shown(x) || !(x.text || x.desc) || KNOWN_OPEN.includes(x.text)) continue;
        const w = x.box.x1 - x.box.x0;
        if (x.box.x0 < -1 || x.box.x1 > W + 1) bad.push(`"${(x.text || x.desc).slice(0, 40)}" runs off the side ${JSON.stringify(x.box)}`);
        else if (x.text && w >= 24 && !clipped(x) && x.box.y0 >= bars.top && x.box.y1 <= bars.bottom && squeezed(x, { minPerChar: 8 })) bad.push(`"${x.text.slice(0, 40)}" is cut short (${w} px)`);
      }
      if (bad.length) problems.push(`${name}: ${bad.slice(0, 6).join('; ')}`);
      return path.basename(file);
    };
    /** a step whose pictures are all taken, then failed when any of them showed a problem */
    const check = (title, fn) => ctx.step(title, async () => {
      const m = problems.length;
      const r = await fn();
      if (problems.length > m) throw new Error(problems.slice(m).join(' | '));
      return r;
    });
    const want = (k) => !ONLY || ONLY.includes(k);
    const restore = () => {
      d.sh(`settings put system font_scale ${base.font && base.font !== 'null' ? base.font : '1.0'}`);
      d.sh(base.density && base.density !== base.physical ? `wm density ${base.density}` : 'wm density reset');
    };
    try {
      await ctx.step(`setup: font scale ${FONT}, display size large (density x${DENSITY}), Wi-Fi, a cold start`, async () => {
        await d.net('wifi'); d.link('full', 'none');
        const phys = Number(base.physical ?? /(\d+)\s*$/.exec(d.sh('wm density').trim().split('\n')[0])[1]);
        d.sh(`settings put system font_scale ${FONT}`);
        d.sh(`wm density ${Math.round(phys * DENSITY)}`);
        await d.sleep(2500);
        await coldStart(ctx);
        await closeWaters(ctx);
        await toMap(ctx);
        return `was font ${base.font}, density ${base.density ?? 'default'}; now ${FONT}, ${Math.round(phys * DENSITY)}`;
      }, { shot: false, stop: true });

      if (want('map')) await check('the map: top bar, rail, key, tab bar', async () => { await d.sleep(3000); return seen('map'); });
      if (want('key')) await check('the map key open', async () => {
        const chip = find(await look(d), 'resource-id="map-key-chip"');
        if (!chip) throw new Error('no Key chip (map-key-chip)');
        tap(d, chip);
        await ctx.until(() => ctx.hasId('map-key-card'), { ms: 8000, what: 'the key card (map-key-card)' });
        const f = await seen('map-key');
        tap(d, find(await look(d), 'resource-id="map-key-chip"') ?? chip);
        return f;
      });
      if (want('search')) await check('search: open, a query and its results', async () => {
        ctx.flow('tap-id', { ID: 'search-field' });
        await d.sleep(1500);
        const a = await seen('search-open').catch((e) => { throw e; });
        ctx.flow('search', { Q });
        await d.sleep(1500);
        const b = await seen('search-results');
        // (T1418) a picked row: it scrolls to the list's top, its "Open <water>" button in view
        ctx.flow('tap-text', { TEXT: ROW });
        await d.sleep(2000);
        const c = await seen('search-picked');
        const H = Number(d.sh('wm size').match(/(\d+)x(\d+)/)[2]);
        const ns = await look(d);
        const go = ns.find((x) => (x.desc || x.text).startsWith(`Open ${Q}`) && shown(x));
        if (!go || go.box.y1 > H) {
          const seenOpen = ns.filter((x) => /^Open/.test(x.desc || x.text)).map((x) => `${x.desc || x.text} ${JSON.stringify(x.box)}`);
          problems.push(`search-picked: the "Open ${Q}" button is not on the screen (H ${H}; Open nodes: ${seenOpen.join('; ') || 'none'})`);
        }
        d.sh('input keyevent 4'); await d.sleep(500);
        return `${a}, ${b}, ${c}`;
      });
      if (want('day')) await check('the day picker', async () => {
        await toMap(ctx);
        const day = find(await look(d), 'resource-id="map-day"');
        if (!day) throw new Error('no day control (map-day)');
        tap(d, day);
        await d.sleep(1500);
        const f = await seen('day');
        d.sh('input keyevent 4'); await d.sleep(500);
        return f;
      });
      if (want('water')) for (const view of ['regs', 'conditions', 'info', 'map']) {
        await check(`a water's page, ${view} tab (${Q})`, async () => {
          await openWater(ctx, { q: Q, row: ROW, view });
          await d.sleep(view === 'regs' ? 2500 : 5000);
          const out = [await seen(`water-${view}`)];
          // (T1418 "C") from 1.3x the Map tab is the short card: its "More about this water" row is on it
          if (view === 'map' && Number(FONT) >= 1.3 && !find(await look(d), 'resource-id="water-map-more-toggle"'))
            throw new Error('the Map tab has no "More about this water" row (layout C, from 1.3x)');
          // (T1418, owner 2026-12-06 "keep today but the land notes scroll") the land notes are on the Rules tab's top; past
          // 1.3x they scroll away with the rules, at or under it they stay pinned under the header. Read by the notes' box
          // (uiautomator still lists a node scrolled out of view): pinned is the same box after the swipe.
          const notesBox = async () => find(await look(d), 'resource-id="access-tags"')?.box ?? null;
          const top = view === 'regs' ? await notesBox() : null;
          if (view === 'regs' && !top) ctx.finding(`${Q}: no land notes on the Rules tab's top (their scroll is not checked)`);
          // the page's length: two more screens down (the first picture is the top)
          for (let i = 1; i <= 2; i++) {
            d.sh('input swipe 16 1900 16 700 500'); await d.sleep(900);
            out.push(await seen(`water-${view}-down${i}`));
            if (top && i === 1) {
              const b = await notesBox();
              const pinned = !!b && Math.abs(b.y0 - top.y0) < 4 && b.y1 - b.y0 > 4;
              if (pinned === Number(FONT) > 1.3)
                throw new Error(Number(FONT) > 1.3 ? 'past 1.3x the land notes stay pinned: they should scroll with the rules'
                  : 'at or under 1.3x the land notes scrolled away: they should stay pinned under the header');
            }
          }
          return out.join(', ');
        });
      }
      if (want('spots')) await check('Spots tab and the add page', async () => {
        await closeWaters(ctx); await toMap(ctx);
        ctx.flow('tab', { TAB: 'Spots' });
        await ctx.until(() => ctx.hasId('spots-add'), { ms: 15_000, what: 'the Spots tab (spots-add)' });
        const a = await seen('spots');
        ctx.flow('tap-id', { ID: 'spots-add' });
        await ctx.until(() => ctx.hasId('add-mine'), { ms: 15_000, what: 'step 1 (add-mine)' });
        const b = await seen('spots-add');
        d.sh('input keyevent 4'); await d.sleep(800);
        return `${a}, ${b}`;
      });
      if (want('more')) {
        await check('More', async () => {
          await toMap(ctx);
          ctx.flow('tab', { TAB: 'More' });
          await ctx.until(() => ctx.hasId('more-screen'), { ms: 15_000, what: 'More (more-screen)' });
          const out = [await seen('more')];
          d.sh('input swipe 16 1900 16 700 500'); await d.sleep(900);
          out.push(await seen('more-down1'));
          return out.join(', ');
        });
        for (const k of ['settings', 'notifications', 'offline', 'help', 'glossary', 'sources', 'about', 'report']) {
          await check(`More: ${k}`, async () => {
            await toMap(ctx);
            ctx.flow('tab', { TAB: 'More' });
            await ctx.until(() => ctx.hasId('more-screen'), { ms: 15_000, what: 'More (more-screen)' });
            const row = await scrollTo(d, `resource-id="menu-item-${k}"`, { top: 300, bottom: 2100 });
            tap(d, row);
            await d.sleep(2500);
            const out = [await seen(`more-${k}`)];
            d.sh('input swipe 16 1900 16 700 500'); await d.sleep(900);
            out.push(await seen(`more-${k}-down1`));
            return out.join(', ');
          });
        }
      }
    } finally {
      restore();
      await d.sleep(1500);
      ctx.finding(`text size put back: font ${base.font}, density ${base.density ?? 'default'}`);
    }
  },
};
