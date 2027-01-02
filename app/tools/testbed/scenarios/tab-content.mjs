// (T1404) THE TAB AND THE SCREEN AGREE. On the Conditions map the Key is opened, then the Facts tab pressed: the bar must say Facts AND
// the screen must be Facts' (its Runs / Depth picker, `info-show`) within a few seconds, never the Conditions foot (`conditions-card`,
// its key card) under a bar that says Facts (seen 4 times in 7 on the 0.11.0 sweep, for over 7 s). Each round: Conditions tab, Key
// open, Facts tab, then the screen read (a uiautomator dump each) for SETTLE_MS. FAILS the round when the Conditions foot is still up after it,
// or Facts' foot never comes. TAB_ROUNDS=n (default 10); the pass count is the step's note.
//
//   node app/tools/testbed/run.mjs tab-content
import path from 'node:path';
import { coldStart, toMap } from './common.mjs';
import { find, look, shown, tap } from '../lib/screen.mjs';

const ROUNDS = Number(process.env.TAB_ROUNDS ?? 10);
const SETTLE_MS = Number(process.env.TAB_SETTLE_MS ?? 5000);
const FACTS = /info:\s*"([^"]+)"/.exec(await import('node:fs').then((fs) => fs.readFileSync(new URL('../../../packages/core/src/waterViews.ts', import.meta.url), 'utf8')))?.[1];

/** a bottom-bar tab by its accessible name (the tab's own label), below the map */
const tabNode = async (d, name) => (await look(d)).find((n) => n.desc === name && shown(n) && n.box.y0 > 1200) ?? null;

export const tabContent = {
  id: 'tab-content',
  title: `The tab and the screen agree (T1404): Conditions, Key open, Facts tab, ${ROUNDS} times`,
  async run(ctx) {
    const d = ctx.device;
    if (!FACTS) throw new Error('core waterViews.ts: no WATER_VIEW_LABEL.info');
    await ctx.step('setup: Wi-Fi, a cold start, the map', async () => {
      await d.net('wifi'); d.link('full', 'none');
      await coldStart(ctx);
      await toMap(ctx);
    }, { shot: false, stop: true });
    await ctx.step(`${ROUNDS} rounds: Conditions, open the Key, press ${FACTS}`, async () => {
      const bad = [];
      for (let r = 1; r <= ROUNDS; r++) {
        const cond = await tabNode(d, 'Conditions');
        if (!cond) throw new Error('no Conditions tab on screen');
        tap(d, cond);
        await ctx.until(() => ctx.hasId('conditions-card'), { ms: 15_000, what: 'the Conditions foot (conditions-card)' });
        if (!ctx.hasId('conditions-opened')) {   // the Key may still be open from the round before
          const chip = find(await look(d), 'resource-id="conditions-key"');
          if (!chip) throw new Error('no key (conditions-key) on the Conditions map');
          tap(d, chip);
        }
        await ctx.until(() => ctx.hasId('conditions-opened'), { ms: 5000, what: 'the open key (conditions-opened)' });
        const facts = await tabNode(d, FACTS);
        if (!facts) throw new Error(`no ${FACTS} tab on screen`);
        tap(d, facts);
        const t0 = Date.now();
        let ok = false;
        while (Date.now() - t0 < SETTLE_MS) {
          const ids = new Set((await look(d)).map((n) => n.id));   // one dump per look (~2 s on the emulator)
          if (ids.has('info-show') && !ids.has('conditions-card')) { ok = true; break; }
        }
        const ms = Date.now() - t0;
        if (!ok) { bad.push(r); d.screenshot(path.join(ctx.dir, `T1404-round-${r}-conditions-under-facts.png`)); }
        console.log(`  round ${r}: ${ok ? `ok after ${ms} ms` : `FAIL: the ${FACTS} tab is lit and the screen is not Facts' after ${SETTLE_MS} ms`}`);
        await d.sleep(1200);
      }
      const note = `${ROUNDS - bad.length} of ${ROUNDS} rounds agreed`;
      if (bad.length) throw new Error(`${note}; the screen stayed on Conditions in rounds ${bad.join(', ')}`);
      return note;
    });
  },
};
