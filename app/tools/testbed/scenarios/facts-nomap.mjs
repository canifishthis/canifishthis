// (T1506) A LAKE'S FACTS CARD WITH NO BROWSE MAP BEHIND IT: a shared water link (https://staging.canifishthis.ca/water/<slug>) opens the STOPPED app
// on the water's page, no map kept under it, so the card may have no browse map behind it. FOUND 12-13: the app still mounts its browse map first, so the card is the WINDOW (`window ask`, `window idle`); either way a Facts map must draw: `window idle` or `map mounted` in the app's `[info]` lines, and a shot. The row says which.
//   node app/tools/testbed/run.mjs facts-nomap   (FACTS_SLUG=cultus-lake-r2)
import fs from 'node:fs';
import path from 'node:path';
import { coldStart } from './common.mjs';

const SLUG = process.env.FACTS_SLUG ?? 'cultus-lake-r2';
const parse = (js, tag) => js.split('\n').filter((l) => l.includes(`[${tag}] `))
  .map((l) => { try { return JSON.parse(l.slice(l.indexOf(`[${tag}] `) + tag.length + 3)); } catch { return null; } }).filter(Boolean);

export const factsNomap = {
  id: 'facts-nomap', inAll: false,
  title: `A lake's Facts card opened from a shared link, no browse map behind it (${SLUG}) (T1506)`,
  async run(ctx) {
    const d = ctx.device;
    const shot = (name) => { const f = path.join(ctx.dir, `nomap-${name}.png`); d.screenshot(f); return f; };
    await ctx.step('cold start on the map, then the water link opens the card', async () => {
      await d.net('wifi');
      d.sh('cmd uimode night no');
      d.stop();
      await d.sleep(1000);
      await coldStart(ctx);
      await ctx.timer(6000, 'a cold start draws its map (first-run notices are past)');
      d.stop();   // the link below COLD-starts the app on the water: with the app running, the card opens over the kept browse map (a window)
      await d.sleep(1500);
      d.logcatClear();
      d.sh(`am start -a android.intent.action.VIEW -d 'https://staging.canifishthis.ca/water/${SLUG}' ${d.APP_ID} >/dev/null`);
      await ctx.until(() => ctx.hasId('water-close') || ctx.hasId('water-back'), { ms: 30_000, what: 'the water page' });
      ctx.flow('tap-id', { ID: 'water-view-info' });
      await ctx.until(() => ctx.hasId('info-depth-map'), { ms: 30_000, what: 'the Facts depth map slot (info-depth-map)' });
      await ctx.timer(8000, 'the card and its own map settle');
      const f = shot('card-light');
      const ev = parse(d.logcatJs(), 'info');
      const names = ev.map((e) => e.ev);
      const row = { mapMounted: names.includes('map mounted'), mapIdle: names.includes('map idle'), windowAsk: names.includes('window ask'), events: names };
      ctx.finding(`facts-nomap: ${JSON.stringify(row)}`);
      fs.writeFileSync(path.join(ctx.dir, 'facts-nomap.json'), `${JSON.stringify(row, null, 1)}\n`);
      if (!row.mapMounted && !names.includes('window idle')) throw new Error(`the card's own map did not draw as expected: ${JSON.stringify(row)} (${f})`);
      return JSON.stringify(row);
    });
  },
};
