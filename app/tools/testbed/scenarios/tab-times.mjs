// (T1303, T733) THE MAP TAB SWITCH, TIMED from the app's own `[tab]` / `[work]` / `[stall]` lines (test-bed build only,
// `@app/map` native/tabProbe.ts). Per switch (Rules, Conditions, Facts = Run timing, Salmon on Rules, Standard): the tap
// (device clock, when `input tap` returned), then the map asked for the new look (`asked`: the render that carries the new
// tab: the bar, picker and menu are in that commit), the style handed (`style handed`: the commit's effects ran, the menu
// is up), the style loaded, the full frame, and the key / colours said drawn (`look said`). All in ms since the tap.
// A benchmark, not pass/fail: numbers in the step lines. First lap = first open of each tab (a cold cache just after the
// fresh install); then TABTIME_LAPS (default 3) warm laps.
//
//   node app/tools/testbed/run.mjs tab-times
import { coldStart, toMap } from './common.mjs';

const LAPS = Number(process.env.TABTIME_LAPS ?? 3);
const parse = (js, tag) => js.split('\n').filter((l) => l.includes(`[${tag}] `))
  .map((l) => { try { return JSON.parse(l.slice(l.indexOf(`[${tag}] `) + tag.length + 3)); } catch { return null; } }).filter(Boolean);

function tabCentres(d) {
  const out = {};
  for (const n of d.screenNodes()) {
    for (const t of ['Rules', 'Conditions', 'Facts']) if (n.text.toUpperCase() === t.toUpperCase() && n.y1 > 1200 && !out[t]) out[t] = [n.cx, n.cy];
  }
  return out;
}

export const tabTimes = {
  id: 'tab-times',
  title: `Map tab switch timed: tap -> menu (commit) -> colours drawn, first open then ${LAPS} warm laps (T1303, T733)`,
  async run(ctx) {
    const d = ctx.device;
    let tabs = {};
    await ctx.step('the map up (cold start, Wi-Fi), the tabs found', async () => {
      await d.net('wifi');
      await coldStart(ctx, { ms: 540_000 });
      await toMap(ctx);
      await ctx.timer(6000, 'the first draw of the fresh install settles before anything is timed');
      tabs = tabCentres(d);
      for (const t of ['Rules', 'Conditions', 'Facts']) if (!tabs[t]) throw new Error(`no "${t}" tab on screen (${JSON.stringify(tabs)})`);
      return `tabs ${JSON.stringify(tabs)}`;
    }, { stop: true });

    const rows = [];
    /** one switch: clear the log, tap, wait, read the app's lines */
    async function sw(what, tap) {
      d.logcatClear();
      const t = await tap();              // the device's epoch ms at the end of the tap command (null: a Maestro tap)
      await ctx.timer(4500, 'the switch and its colouring finish before the log is read');
      const js = d.logcatJs();
      const ev = parse(js, 'tab'), stalls = parse(js, 'stall').map((s) => s.ms).filter((m) => m >= 50);
      const work = js.split('\n').filter((l) => l.includes('[work] ')).map((l) => l.slice(l.indexOf('[work] ') + 7).trim());
      const at = (name) => ev.find((e) => e.ev === name)?.at;
      const a = at('asked'), h = at('style handed'), l = at('style loaded'), f = at('full frame'), s = [...ev].reverse().find((e) => e.ev === 'look said')?.at;
      const rel = (x, y) => (x !== undefined && y !== undefined ? Math.round(x - y) : null);
      const st = parse(js, 'stall').filter((x) => x.ms >= 50).map((x) => `${x.ms}@${Math.round((x.at - (a ?? x.at)))}`);
      const row = { what, stallsAt: st, tapToAsked: t ? rel(a, t) : null, askedToHanded: rel(h, a), askedToLoaded: rel(l, a), askedToFull: rel(f, a), askedToSaid: rel(s, a),
                    stalls, work, events: ev.map((e) => (e.changed ? `${e.ev}(${e.changed})` : e.ev)).join('>') };
      rows.push(row);
      return row;
    }
    const tapTab = (t) => async () => { const r = d.sh(`input tap ${tabs[t][0]} ${tabs[t][1]}; date +%s%3N`).trim().split('\n').pop(); return Number(r); };
    const flowTap = (id) => async () => { ctx.flow('tap-id', { ID: id }); return null; };
    const closeCoach = async () => {
      for (let k = 0; k < 3; k++) {
        const w = d.screenText(), b = ['Skip', 'Got it'].find((x) => w.includes(x));
        if (!b) break;
        ctx.flow('tap-text', { TEXT: b }); await ctx.timer(1500, 'a coach mark closes');
      }
    };
    for (let lap = 0; lap <= LAPS; lap++) {
      const tag = lap === 0 ? 'first open' : `warm ${lap}`;
      await ctx.step(`lap ${tag}`, async () => {
        const seq = [['Conditions', tapTab('Conditions')], ['Rules', tapTab('Rules')], ['Run timing (Facts)', tapTab('Facts')], ['Rules', tapTab('Rules')],
                     ['Salmon', flowTap('regs-paint-salmon')], ['Standard', flowTap('regs-paint-standard')]];
        const out = [];
        for (const [name, tap] of seq) {
          await closeCoach();
          const r = await sw(`${tag}: ${name}`, tap);
          out.push(`${name}: tap->asked ${r.tapToAsked}, ->menu ${r.askedToHanded}, ->loaded ${r.askedToLoaded}, ->full ${r.askedToFull}, ->colours ${r.askedToSaid}; stalls(ms@after asked) ${r.stallsAt.join(',') || '-'}; work ${r.work.join('; ') || '-'}`);
        }
        return out.join('\n');
      });
    }
    await ctx.step('the numbers as JSON', async () => {
      const fs = await import('node:fs');
      const path = await import('node:path');
      fs.writeFileSync(path.join(ctx.dir, 'tab-times.json'), `${JSON.stringify(rows, null, 1)}\n`);
      return `${rows.length} switches -> tab-times.json`;
    }, { shot: false });
  },
};
