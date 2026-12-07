// (T1418) iPHONE: THE KEY SCREENS AT THE LARGEST ACCESSIBILITY TEXT SIZE, shot. The simulator's content size is set to
// `accessibility-extra-extra-extra-large` (the top of the Larger Accessibility Sizes) for the walk and PUT BACK to what it was
// in `finally` (the kept simulator is shared). One picture per screen (`T1418-ios-<tag>-<n>-<name>.png`); the iOS tree
// gives no pixel boxes here, so the pictures are the check: look at them. The step fails when a screen cannot be reached.
// Registered in run-ios.mjs's SCENARIOS (not in `all`).
//   node app/tools/testbed/run-ios.mjs largest-text-ios     (LARGEST_TAG=before|after, LARGEST_SIZE=<simctl size>, LARGEST_ONLY=map,search,day,water,spots,more,report)
import fs from 'node:fs';
import path from 'node:path';
import { runYaml } from '../lib/ios-flow.mjs';

const TAG = process.env.LARGEST_TAG ?? 'run';
const SIZE = process.env.LARGEST_SIZE ?? 'accessibility-extra-extra-extra-large';
const ONLY = process.env.LARGEST_ONLY ? process.env.LARGEST_ONLY.split(',') : null;
const Q = process.env.LARGEST_Q ?? 'Coquitlam River';
const ROW = process.env.LARGEST_ROW ?? 'Show Coquitlam River,.*';
const TABS = { regs: 'Rules', conditions: 'Conditions', info: 'Facts', map: 'Map' };

// The query typed over a clean field: Maestro's eraseText leaves letters behind at this size ("Coquitlam RiverRiver"),
// so the field's own clear button is tapped first; the keyboard's Search key is tapped after (a row under the keyboard is
// otherwise "tapped" on its keys). The screen's words are kept beside the pictures.
// The search sheet closed (its ‹ button), so the tab bar's own tabs are reached.
function closeSearch(ctx) {
  runYaml(ctx.dir, `close-search-${Date.now()}`, `appId: ca.canifishthis.app
---
- runFlow:
    when: { visible: "Close search" }
    commands:
      - tapOn: "Close search"
`);
}

// The result row opened: tapped (the map frames it), then its "Open <water>" button tapped where it stands. (T1418, owner
// 2026-12-06 "Fix both") the picked row scrolls to the list's top at this size, so the button is in view with no swipe:
// this step is the proof (it swiped the sheet up to it before the fix).
function openResult(ctx) {
  const r = runYaml(ctx.dir, `open-${Date.now()}`, `appId: ca.canifishthis.app
---
- tapOn: { text: "${ROW}", index: 0 }
- waitForAnimationToEnd: { timeout: 4000 }
- tapOn: { text: "Open ([^s]|s[^p]|sp[^o]|spo[^t]|spot[^ ]).*", index: 0 }
- waitForAnimationToEnd: { timeout: 4000 }
`);
  if (!r.ok) throw new Error(`open ${ROW} failed: ${r.said}`);
}

// A sheet closed by its Done button.
function closeSheet(ctx) {
  runYaml(ctx.dir, `close-sheet-${Date.now()}`, `appId: ca.canifishthis.app
---
- runFlow:
    when: { visible: "Done" }
    commands:
      - tapOn: "Done"
`);
}

async function find(ctx, q) {
  const r = runYaml(ctx.dir, `find-${Date.now()}`, `appId: ca.canifishthis.app
---
- tapOn: { id: "search-field" }
- runFlow:
    when: { visible: "Clear search text" }
    commands:
      - tapOn: "Clear search text"
- tapOn: { id: "search-field" }
- inputText: "${q}"
- tapOn: { id: "Search" }
- waitForAnimationToEnd: { timeout: 4000 }
`);
  if (!r.ok) throw new Error(`search for ${q} failed: ${r.said}`);
  await ctx.device.sleep(1500);
  const w = ctx.device.screenText();
  fs.writeFileSync(path.join(ctx.dir, `T1418-ios-words-${Date.now()}.txt`), [...w, '--- ids', ...(w.ids ?? [])].join('\n'));
}

export const largestTextIos = {
  id: 'largest-text-ios',
  inAll: false,
  title: 'T1418: the key screens at the largest accessibility text size',
  async run(ctx) {
    const d = ctx.device;
    const set = (v) => d.simctl(['ui', d.udid(), 'content_size', v]);
    const was = d.simctl(['ui', d.udid(), 'content_size']).toString().trim().split(/\s+/).pop() || 'large';
    let n = 0;
    const problems = [];
    /** one picture, and the screen's word list read: a known label missing from it (a word cut off the screen's tree, a
     *  screen not reached) FAILS the step once its pictures are taken. The iOS tree gives no boxes, so no squeeze test. */
    const seen = async (name, labels = []) => {
      await d.sleep(900);
      const f = path.join(ctx.dir, `T1418-ios-${TAG}-${String(++n).padStart(2, '0')}-${name}.png`);
      d.screenshot(f);
      const words = d.screenText();
      for (const l of labels) if (!words.some((x) => (l instanceof RegExp ? l.test(x) : x === l))) problems.push(`${name}: no "${l}" on the screen`);
      return path.basename(f);
    };
    const check = (title, fn) => ctx.step(title, async () => {
      const m = problems.length;
      const r = await fn();
      if (problems.length > m) throw new Error(problems.slice(m).join(' | '));
      return r;
    });
    const TAB_BAR = ['Rules', 'Conditions', 'Facts', 'Spots', 'More'];
    const want = (k) => !ONLY || ONLY.includes(k);
    const down = () => ctx.swipe([200, 700], [200, 250], 500);
    try {
      await ctx.step(`setup: content size ${SIZE} (was ${was}), a cold start`, async () => {
        await d.net('wifi');
        set(SIZE);
        await d.sleep(2500);
        await ctx.ios.coldStart(ctx, { ms: 600_000 });
        return `was ${was}`;
      });
      if (want('map')) await check('the map: top bar, rail, tab bar', async () => { await d.sleep(3000); return seen('map', [...TAB_BAR, 'Search waters and towns', 'My location', 'Choose layers']); });
      if (want('search')) await check('search: a query, its results, a picked row (its Open button in view)', async () => {
        await find(ctx, Q);
        await d.sleep(2000);
        const a = await seen('search-results', [Q, 'Close search', 'Clear search text']);
        const r = runYaml(ctx.dir, `pick-${Date.now()}`, `appId: ca.canifishthis.app
---
- tapOn: { text: "${ROW}", index: 0 }
- waitForAnimationToEnd: { timeout: 4000 }
`);
        if (!r.ok) throw new Error(`tap ${ROW} failed: ${r.said}`);
        const b = await seen('search-picked', [/^Open Coquitlam River/]);
        return `${a}, ${b}`;
      });
      if (want('day')) await check('the day picker (Earlier / Today / Later in view)', async () => {
        await ctx.ios.toMap(ctx);
        closeSearch(ctx); await d.sleep(800);
        ctx.flow('tap-id', { ID: 'map-day' });
        await d.sleep(1500);
        const f = await seen('day', [/^(Day before|One day earlier)$/, /^(Day after|One day later)$/]);
        closeSheet(ctx);
        return f;
      });
      if (want('water')) for (const [view, tab] of Object.entries(TABS)) {
        await check(`a water's page, ${view} tab (${Q})`, async () => {
          await ctx.ios.toMap(ctx);
          closeSearch(ctx); await d.sleep(800);
          await find(ctx, Q);
          await d.sleep(1500);
          openResult(ctx);
          await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: 'the water page (water-back)' });
          ctx.flow('tab', { TAB: tab });
          await d.sleep(view === 'regs' ? 2500 : 6000);
          const out = [await seen(`water-${view}`, ['Rules', 'Conditions', 'Facts', 'Map'])];
          // (T1418 "C") at an accessibility size (past 1.3x) the Map tab is the short card, its "More about this water" row on it
          if (view === 'map' && SIZE.startsWith('accessibility') && !d.hasId('water-map-more-toggle'))
            throw new Error('the Map tab has no "More about this water" row (layout C, from 1.3x)');
          // (T1418, owner 2026-12-06 "keep today but the land notes scroll") past 1.3x (React Native's iOS scale: every
          // accessibility size and extra-extra-extra-large, 1.353) the land notes scroll away with the rules; at or under
          // it they stay pinned under the header. Read by the notes' box (Maestro's tree may list nodes scrolled out of view):
          // pinned is the same box after the swipe.
          const grownIos = /^(accessibility|extra-extra-extra-large)/.test(SIZE);
          const notesBox = () => d.nodes().find((x) => x.id === 'access-tags')?.box ?? null;
          const top = view === 'regs' ? notesBox() : null;
          if (view === 'regs' && !top) ctx.finding(`${Q}: no land notes on the Rules tab's top (their scroll is not checked)`);
          for (let i = 1; i <= 2; i++) {
            down(); await d.sleep(900); out.push(await seen(`water-${view}-down${i}`));
            if (top && i === 1) {
              const b = notesBox();
              const pinned = !!b && Math.abs(b.y0 - top.y0) < 4;
              if (pinned === grownIos)
                throw new Error(grownIos ? 'past 1.3x the land notes stay pinned: they should scroll with the rules'
                  : 'at or under 1.3x the land notes scrolled away: they should stay pinned under the header');
            }
          }
          return out.join(', ');
        });
      }
      if (want('spots')) await check('Spots tab', async () => {
        await ctx.ios.toMap(ctx);
        closeSearch(ctx); await d.sleep(800);
        ctx.flow('tab', { TAB: 'Spots' });
        await d.sleep(2000);
        return seen('spots', [/^Spots$/, /^Add/, ...TAB_BAR]);
      });
      if (want('more')) await check('More', async () => {
        await ctx.ios.toMap(ctx);
        closeSearch(ctx); await d.sleep(800);
        ctx.flow('tab', { TAB: 'More' });
        await d.sleep(2000);
        const out = [await seen('more', [/^More$/, /^Back$/, ...TAB_BAR])];
        down(); await d.sleep(900); out.push(await seen('more-down1'));
        return out.join(', ');
      });
      // (T1418, owner 2026-12-06 "Let them grow") Report a problem: its kind chips grow with the text and wrap onto new rows
      if (want('report')) await check('More: Report a problem (the kind chips)', async () => {
        await ctx.ios.toMap(ctx);
        closeSearch(ctx); await d.sleep(800);
        ctx.flow('report-open', {});
        await ctx.until(() => d.hasId('menu-page-report'), { ms: 15_000, what: 'Report a problem (menu-page-report)' });
        return seen('report', ['Wrong rule', 'Wrong place on the map', 'App bug']);
      });
    } finally {
      set(was);
      ctx.finding(`content size put back to ${was}`);
    }
  },
};
