// (T1535, T1506) A LAKE'S FACTS PAGE, COLD THEN WARM. Per cycle: force-stop, launch, the map's Facts tab, search the lake, "Open",
// (the Facts view tapped when the water opens on another) and the app's own `[info]` lines (test-bed build only,
// `openProbe.stamp` in WaterViews / MiniMap: the page's first render, each part arriving: sheet, store, section, facts file, lake
// file, box, the pinned map's first render, the map view's first mount, style, frame and rest (T1506), the map's first draw) on the app's clock, with `[work]` (decode steps >= 20 ms),
// `[hold]` and `[shown]` (when the held pane showed). Then the same open again on the same process (the warm one).
// A benchmark: numbers in the step lines, ms since the page's first render.
//
//   node app/tools/testbed/run.mjs facts-open    (FACTS_LAKE="Cultus Lake", FACTS_ROW="Lake · .*", FACTS_CYCLES=3)

const LAKE = process.env.FACTS_LAKE ?? 'Cultus Lake';
const ROW = process.env.FACTS_ROW ?? 'Lake · .*';
const CYCLES = Number(process.env.FACTS_CYCLES ?? 3);
const parse = (js, tag) => js.split('\n').filter((l) => l.includes(`[${tag}] `))
  .map((l) => { try { return JSON.parse(l.slice(l.indexOf(`[${tag}] `) + tag.length + 3)); } catch { return null; } }).filter(Boolean);

export const factsOpen = {
  id: 'facts-open', inAll: false,
  title: `A lake's Facts page: the first open after a cold start against the second (${LAKE}), ${CYCLES} cycles (T1535, T1506)`,
  async run(ctx) {
    const d = ctx.device;
    // The Mapbox screen never goes idle for uiautomator, so nothing here reads the screen: Maestro's flows tap, the app's own lines say what drew.
    const lines = () => parse(d.logcatJs(), 'info');
    /** one open from the map: search, Open; waits for the page's first render and its map's first draw (or 25 s); the app's lines */
    async function open(what) {
      d.logcatClear();
      for (let t = 1; ; t++) { try { ctx.flow('search', { Q: LAKE }); break; } catch (e) { if (t >= 3) throw e; await d.sleep(2000); } }   // poll interval: Maestro's typing into the field
      for (let t = 1; ; t++) { try { ctx.flow('open-result', { LINE: ROW }); break; } catch (e) { if (t >= 3) throw e; await d.sleep(3000); } }   // poll interval: the result list on a slow phone
      await ctx.timer(2500, 'the water opens on its Rules view and its pane shows');
      ctx.flow('tap-id', { ID: 'water-view-info' });     // a search opens on Rules: the Facts view is the next tap
      const end = Date.now() + 25_000;
      let seenAt = 0;
      while (Date.now() < end) {
        const ev = lines();
        if (ev.some((e) => e.ev === 'render') && !seenAt) seenAt = Date.now();
        if (ev.some((e) => e.ev === 'map drawn' || e.ev === 'window idle') || (seenAt && Date.now() - seenAt > 12_000)) break;
        await d.sleep(400);
      }
      await ctx.timer(3000, 'the page and its map settle before the log is read');
      const js = d.logcatJs();
      const ev = parse(js, 'info');
      const z = ev.find((e) => e.ev === 'render')?.at;
      const rel = (n) => { const e = ev.find((x) => x.ev === n); return e && z !== undefined ? Math.round(e.at - z) : null; };
      const shownAt = parse(js, 'shown')[0]?.wall;
      return { what, rendered: z !== undefined, sheet: rel('sheet'), store: rel('store'), section: rel('section'), facts: rel('facts'), lakes: rel('lakes'),
               box: rel('box'), pinned: rel('pinned'), mapMounted: rel('map mounted'), mapStyle: rel('map style'), mapFrame: rel('map frame'),
               mapIdle: rel('map idle'), windowAsk: rel('window ask'), windowFit: rel('window fit'), windowIdle: rel('window idle'), mapDrawn: rel('map drawn'), paneShown: shownAt && z !== undefined ? Math.round(shownAt - z) : null,
               work: js.split('\n').filter((l) => l.includes('[work] ')).map((l) => l.slice(l.indexOf('[work] ') + 7).trim()).filter((w) => !/colour|phone style/.test(w)),
               hold: parse(js, 'hold').map((h) => h.how) };
    }
    const rows = [];
    for (let i = 1; i <= CYCLES; i++) {
      await ctx.step(`cycle ${i}/${CYCLES}: cold start, the Facts tab, ${LAKE} opened (cold), closed, opened again (warm)`, async () => {
        await d.net('wifi');
        d.stop();
        await d.sleep(1000);                                          // after the stop
        d.launch();
        await ctx.timer(Number(process.env.FACTS_BOOT_MS ?? 25_000), 'a cold start draws its map and the release is up');
        for (let t = 1; ; t++) { try { ctx.flow('tab', { TAB: 'Facts' }); break; } catch (e) { if (t >= 3) throw e; await d.sleep(4000); } }   // poll interval: Maestro's tap on a map that is still starting
        await ctx.timer(5000, 'the Facts tab draws and the start-up work settles');
        const cold = await open('cold');
        ctx.flow('tap-id', { ID: 'water-close' });
        await ctx.timer(3000, 'the page closes');
        const warm = await open('warm');
        ctx.flow('tap-id', { ID: 'water-close' });
        rows.push({ cycle: i, cold, warm });
        return JSON.stringify({ cold, warm });
      });
    }
    ctx.finding(`facts-open rows: ${JSON.stringify(rows)}`);
  },
};
