// (T1417) iPHONE: the Info map's numbered badges read their numbers ("4–5"), never the operator words ("min–max").
// Mamquam River from search, its Info tab, the map's "Along the river" badges: a shot (`T1417-ios-<look>.png`) and the
// screen's words read. The badges are map text, not screen words: the words check is weak and ONLY the screenshot counts. Satellite is the tester's setting; light by default.
//   node app/tools/testbed/run-ios.mjs t1417-ios      (T1417_WATER narrows to another water, T1417_LINE its result line)
import path from 'node:path';

const WATER = process.env.T1417_WATER ?? 'Mamquam';
const LINE = process.env.T1417_LINE ?? '.*Mamquam River.*';

export const t1417Ios = {
  id: 't1417-ios',
  inAll: false,
  title: "T1417: the Info map's badges read their numbers, not min/max",
  async run(ctx) {
    const d = ctx.device;
    await ctx.step(`${WATER}: search, its page, Info: the badges' words`, async () => {
      await ctx.ios.coldStart(ctx, { ms: 600_000 });
      await d.sleep(4000);
      ctx.flow('search', { Q: WATER });
      await d.sleep(2000);
      ctx.flow('open-result', { LINE });
      await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: 'the water page (water-back)' });
      d.screenshot(path.join(ctx.dir, 'T1417-ios-map.png'));
      ctx.flow('tab', { TAB: 'Facts' });   // the water page's tabs: Rules | Conditions | Facts | Map (the page opens on Map here)
      await d.sleep(8000);
      d.screenshot(path.join(ctx.dir, 'T1417-ios-info.png'));
      const words = d.screenText();
      const bad = words.filter((x) => /\bmin\b|\bmax\b/i.test(x));
      if (bad.length) throw new Error(`the Info map says ${JSON.stringify(bad)}`);
      // the map's badges are drawn by the map, not in the screen's words: only the screenshot proves them (look at it)
      return `screenshot T1417-ios-info.png taken; its words hold no min / max, but only the PICTURE shows the badges (${words.length} words read)`;
    });
  },
};
