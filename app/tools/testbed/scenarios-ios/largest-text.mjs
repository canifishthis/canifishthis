// (T1418) iPHONE: THE KEY SCREENS AT THE LARGEST ACCESSIBILITY TEXT SIZE, shot. The simulator's content size is set to
// `accessibility-extra-extra-extra-large` (the top of the Larger Accessibility Sizes) for the walk and PUT BACK to what it was
// in `finally` (the kept simulator is shared). One picture per screen (`T1418-ios-<tag>-<n>-<name>.png`); the iOS tree
// gives no pixel boxes here, so the pictures are the check: look at them. The step fails when a screen cannot be reached.
// Registered in run-ios.mjs's SCENARIOS (not in `all`).
//   node app/tools/testbed/run-ios.mjs largest-text-ios     (LARGEST_TAG=before|after, LARGEST_SIZE=<simctl size>, LARGEST_ONLY=map,search)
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

// The result row opened: tapped (the map frames it), then the sheet is swiped up to its "Open <water>" button, which at this
// size sits under the fold (iOS's top size is about 3x; open-result's own tap finds no button on the screen).
function openResult(ctx) {
  const r = runYaml(ctx.dir, `open-${Date.now()}`, `appId: ca.canifishthis.app
---
- tapOn: { text: "${ROW}", index: 0 }
- waitForAnimationToEnd: { timeout: 4000 }
- swipe: { start: "50%, 90%", end: "50%, 40%", duration: 600 }
- swipe: { start: "50%, 60%", end: "50%, 80%", duration: 600 }
- tapOn: { text: "Open ([^s]|s[^p]|sp[^o]|spo[^t]|spot[^ ]).*", index: 0 }
- waitForAnimationToEnd: { timeout: 4000 }
`);
  if (!r.ok) throw new Error(`open ${ROW} failed: ${r.said}`);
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
    const seen = async (name) => {
      await d.sleep(900);
      const f = path.join(ctx.dir, `T1418-ios-${TAG}-${String(++n).padStart(2, '0')}-${name}.png`);
      d.screenshot(f);
      return path.basename(f);
    };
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
      if (want('map')) await ctx.step('the map: top bar, rail, tab bar', async () => { await d.sleep(3000); return seen('map'); });
      if (want('search')) await ctx.step('search: a query and its results', async () => {
        await find(ctx, Q);
        await d.sleep(2000);
        return seen('search-results');
      });
      if (want('water')) for (const [view, tab] of Object.entries(TABS)) {
        await ctx.step(`a water's page, ${view} tab (${Q})`, async () => {
          await ctx.ios.toMap(ctx);
          closeSearch(ctx); await d.sleep(800);
          await find(ctx, Q);
          await d.sleep(1500);
          openResult(ctx);
          await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: 'the water page (water-back)' });
          ctx.flow('tab', { TAB: tab });
          await d.sleep(view === 'regs' ? 2500 : 6000);
          const out = [await seen(`water-${view}`)];
          for (let i = 1; i <= 2; i++) { down(); await d.sleep(900); out.push(await seen(`water-${view}-down${i}`)); }
          return out.join(', ');
        });
      }
      if (want('spots')) await ctx.step('Spots tab', async () => {
        await ctx.ios.toMap(ctx);
        closeSearch(ctx); await d.sleep(800);
        ctx.flow('tab', { TAB: 'Spots' });
        await d.sleep(2000);
        return seen('spots');
      });
      if (want('more')) await ctx.step('More', async () => {
        await ctx.ios.toMap(ctx);
        closeSearch(ctx); await d.sleep(800);
        ctx.flow('tab', { TAB: 'More' });
        await d.sleep(2000);
        const out = [await seen('more')];
        down(); await d.sleep(900); out.push(await seen('more-down1'));
        return out.join(', ');
      });
    } finally {
      set(was);
      ctx.finding(`content size put back to ${was}`);
    }
  },
};
