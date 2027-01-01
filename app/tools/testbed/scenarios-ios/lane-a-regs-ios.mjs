// (PR 873, T1552 + T1551) iPHONE: the Keep tab on Vedder River, shot — the "How to tell a hatchery fish" link (T1552) and the
// White sturgeon licence line (T1551, the sub-line look C the owner chose), at the content sizes
// LA_SIZES (default large = 1.0, extra-extra-extra-large = 1.353 ≈ 1.3). The content size is put back in `finally`.
//   LA_TAG=before|after LA_WHAT=hatch,stamp node app/tools/testbed/run-ios.mjs lane-a-regs-ios
import fs from 'node:fs';
import path from 'node:path';
import { ScreenUnread } from '../lib/dump.mjs';
import { runYaml } from '../lib/ios-flow.mjs';

const TAG = process.env.LA_TAG ?? 'run';
const SIZES = (process.env.LA_SIZES ?? 'large,extra-extra-extra-large').split(',');
const WHAT = (process.env.LA_WHAT ?? 'hatch,stamp').split(',');
const Q = process.env.LA_Q ?? 'Vedder River';
const ROW = process.env.LA_ROW ?? 'Show Vedder River,.*';
const NAME = { large: '1.0', 'extra-extra-extra-large': '1.3' };

const closeSearch = (ctx) => runYaml(ctx.dir, `close-search-${Date.now()}`, `appId: ca.canifishthis.app
---
- runFlow:
    when: { visible: "Close search" }
    commands:
      - tapOn: "Close search"
`);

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
}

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

export const laneARegsIos = {
  id: 'lane-a-regs-ios', inAll: false, title: 'PR 873: the hatchery link and the sturgeon licence line on the iPhone, text 1.0 and 1.3',
  async run(ctx) {
    const d = ctx.device;
    const set = (v) => d.simctl(['ui', d.udid(), 'content_size', v]);
    const was = d.simctl(['ui', d.udid(), 'content_size']).toString().trim().split(/\s+/).pop() || 'large';
    const shot = async (name) => { await d.sleep(900); const f = path.join(ctx.dir, `LA-ios-${TAG}-${name}.png`); d.screenshot(f); return path.basename(f); };
    const has = (re) => d.screenText().some((w) => re.test(w));
    const bring = async (re, n = 14) => {
      for (let i = 0; i < n && !has(re); i++) { ctx.swipe([200, 700], [200, 250], 500); await d.sleep(700); }
      if (!has(re)) throw new Error(`${re} never came on the screen`);
      // the found line sits under the sticky header: drag the page DOWN so the fish name above it shows too
      ctx.swipe([200, 380], [200, 620], 400); await d.sleep(900);
    };
    const open = async () => {
      // the Mac is loaded: a slow screen is tried again, from the map
      for (let i = 1; ; i++) {
        try {
          await ctx.ios.toMap(ctx); closeSearch(ctx); await d.sleep(1500);
          await find(ctx, Q); await d.sleep(4000); openResult(ctx);
          await ctx.until(() => d.hasId('water-back'), { ms: 40_000, what: 'the water page (water-back)' });
          break;
        } catch (e) { if (i >= 3) throw e; ctx.finding(`open ${Q}: try ${i} failed (${String(e.message).slice(0, 80)}); again`); await d.sleep(5000); }
      }
      ctx.flow('tab', { TAB: 'Rules' }); await d.sleep(3000);
    };
    try {
      for (const size of SIZES) {
        const sc = NAME[size] ?? size;
        await ctx.step(`content size ${size} (${sc}): cold start`, async () => {
          await d.net('wifi'); set(size); await d.sleep(2500);
          await ctx.ios.coldStart(ctx, { ms: 600_000 });
        });
        for (const look of (WHAT.includes('stamp') ? ['C'] : ['C'])) {
          await ctx.step(`size ${sc}, look ${look}: ${Q}`, async () => {
            await open();
            const out = [];
            if (look === 'C' && WHAT.includes('hatch')) {
              // the trout fold is only in season: on a date with no "Trout and char" fold the hatchery step is skipped, said, and the
              // sturgeon line (any date) is still shot
              try {
                ctx.flow('tap-text', { TEXT: 'Trout and char.*' }); await d.sleep(1800);
                await bring(/How to tell a hatchery fish/);
                out.push(await shot(`hatch-${sc}`));
              } catch (e) { if (e instanceof ScreenUnread) throw e; ctx.finding(`hatch step skipped (no Trout and char fold on this date): ${String(e.message).slice(0, 90)}`); await shot(`nohatch-${sc}`); }
            }
            if (WHAT.includes('stamp')) {
              await bring(/You need White Sturgeon Conservation Licence/, 20);
              out.push(await shot(`stamp${look}-${sc}`));
            }
            return out.join(', ');
          });
        }
      }
    } finally {
      set(was);
      ctx.finding(`content size put back to ${was}`);
    }
  },
};
