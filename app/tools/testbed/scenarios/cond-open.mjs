// (T1569) A STREAM TAPPED ON THE CONDITIONS MAP, TIMED TO ITS READING AND CHART DRAWN. Owner 2026-12-14 (Pixel, rc.3, Chehalis
// River): "when clicking on stelream to open conditions it is super slow." Per case: search the water, Open, Back (the map comes
// back framed on it, `regs-open`), the app's own word on where it answers a tap (`[target]`), the Conditions tab, then COND_TAPS
// taps there (the first = the first Conditions open of that water on this process, then warm), each closed by Back. Timed on the
// device clock from the injected tap: the held pane shown (`[shown]`, T716) and each step of the Conditions view (`[info]
// cond:*`, test-bed build only: `WaterConditions` and `ConditionsPanel` stamp them; `cond:drawn` = the frame after the panel says
// it is whole: its reading and its chart in, the same `usePaneReady` condition the pane hold waits on; `seen` = the later of
// that and the pane shown, what the reader waits for). The lead gauge the panel
// charted is named (`station`; null: no gauge speaks for the reach). A benchmark: numbers in the step lines and `cond-open.json`
// beside the report, which the speed report reads (`lib/speed.mjs`). Nothing on screen is read (the Mapbox screen never goes idle
// for uiautomator), except the coach marks a first visit to the Conditions tab may show.
//
//   node app/tools/testbed/run.mjs cond-open     (COND_TAPS=n, default 3; COND_CASES=chehalis,chilliwack,coquitlam,norrish)
import fs from 'node:fs';
import path from 'node:path';
import { coldStart, toMap } from './common.mjs';
import { settledTarget, targets } from './regs-open.mjs';

const TAPS = Number(process.env.COND_TAPS ?? 3);
export const CASES = [
  { id: 'chehalis', q: 'Chehalis River', row: 'Stream · .*' },          // the owner's (Pixel, rc.3)
  { id: 'chilliwack', q: 'Chilliwack River', row: 'Stream · .*' },
  { id: 'coquitlam', q: 'Coquitlam River', row: 'Stream · .*' },
  { id: 'norrish', q: 'Norrish Creek', row: 'Stream · Region 2 · MU 2-8 · near Dewdney.*' },
].filter((c) => !process.env.COND_CASES || process.env.COND_CASES.split(',').includes(c.id));

const parse = (js, tag) => js.split('\n').filter((l) => l.includes(`[${tag}] `))
  .map((l) => { try { return JSON.parse(l.slice(l.indexOf(`[${tag}] `) + tag.length + 3)); } catch { return null; } }).filter(Boolean);

/** One tap's timings (ms since the tap, device clock) from the log since it was cleared. Exported for its unit test. */
export function tapTimes(js, tappedAt) {
  const info = parse(js, 'info').filter((e) => typeof e.ev === 'string' && e.ev.startsWith('cond:') && e.at >= tappedAt);
  const at = (ev) => { const e = info.find((x) => x.ev === `cond:${ev}`); return e ? Math.round(e.at - tappedAt) : null; };
  const shown = parse(js, 'shown').find((x) => x.wall >= tappedAt);
  const drawn = info.find((x) => x.ev === 'cond:drawn');
  return {
    shown: shown ? Math.round(shown.wall - tappedAt) : null,
    render: at('render'), section: at('section'), measures: at('measures'), place: at('place'), parts: at('parts'), days: at('days'),
    panel: at('panel'), view: at('view'), settled: at('settled'), reading: at('reading'), known: at('known'), chart: at('chart'),
    drawn: at('drawn'), station: drawn ? drawn.station ?? null : undefined,
    // WHAT THE READER WAITS FOR: the reading and chart on screen, the later of the panel drawn whole and the pane shown (a held
    // pane is drawn behind the map); a pane opened with no hold shows at once (no `[shown]`): its draw is the time
    seen: drawn ? Math.max(Math.round(drawn.at - tappedAt), shown ? Math.round(shown.wall - tappedAt) : 0) : null,
    // the map tap's own trace (`[open]`, written ~1.5 s after the pane shows): how long the tap took to reach JS (`press`), and
    // each stage after that (ms since the press: hit test, opener, shown)
    ...(() => {
      const o = parse(js, 'open').at(-1);
      if (!o) return { press: null, open: null };
      const marks = Object.fromEntries(Object.entries(o.marks ?? {}).map(([k, v]) => [k, v[0]]));
      return { press: o.wall ? Math.round(o.wall - tappedAt) : null, open: { ...marks, sql: o.sql, sqlWait: o.sqlWait, lagMax: o.lagMax } };
    })(),
    hold: parse(js, 'hold').map((h) => h.how),
    stalls: parse(js, 'stall').map((s) => s.ms).filter((m) => m >= 50),
    work: js.split('\n').filter((l) => l.includes('[work] ')).map((l) => l.slice(l.indexOf('[work] ') + 7).trim()),
  };
}

export const condOpen = {
  id: 'cond-open', inAll: false,
  title: `A stream tapped on the Conditions map, timed to its reading and chart drawn (${CASES.map((c) => c.id).join(', ')} × ${TAPS}) (T1569)`,
  async run(ctx) {
    const d = ctx.device;
    const rows = [];
    const keep = () => fs.writeFileSync(path.join(ctx.dir, 'cond-open.json'), `${JSON.stringify(rows, null, 1)}\n`);
    await ctx.step('the map up (cold start, Wi-Fi)', async () => {
      await d.net('wifi'); d.link('full', 'none');
      await coldStart(ctx, { ms: 540_000 });
      await ctx.timer(4000, 'the first draw settles');
    }, { stop: true });
    for (const c of CASES) {
      let at = null;
      await ctx.step(`${c.id}: search "${c.q}", Open, Back (the map framed on it), its tap target`, async () => {
        await toMap(ctx);
        d.logcatClear();                                     // a [target] from the water before is not this one's
        ctx.flow('search', { Q: c.q });
        ctx.flow('open-result', { LINE: c.row });
        await ctx.timer(3500, 'the water opens on its Rules view');
        d.sh('input keyevent 4');
        await ctx.timer(3000, 'Back to the map framed on the water');
        at = await settledTarget(ctx, 30_000, 5000);
        if (!at) throw new Error(targets(ctx).length ? 'the app searched and found no tap target for the water ([target] {"none":true})'
          : 'the app named no tap target for the water (no [target] line)');
        ctx.flow('tab', { TAB: 'Conditions' });
        await ctx.timer(5000, 'the Conditions colouring is drawn before the tap');
        for (let k = 0; k < 3; k++) {                         // a first visit's coach marks, closed as a reader would
          const w = d.screenText(), b = ['Skip', 'Got it'].find((x) => w.includes(x));
          if (!b) break;
          ctx.flow('tap-text', { TEXT: b }); await ctx.timer(1500, 'a coach mark closes');
        }
        return `target at ${at.x},${at.y} px`;
      });
      if (!at) continue;
      for (let i = 1; i <= TAPS; i++) {
        let opened = false;
        await ctx.step(`${c.id}: tap ${i}/${TAPS} on the Conditions map → the reading and chart drawn`, async () => {
          d.logcatClear();
          const tappedAt = Number(d.sh(`input tap ${at.x} ${at.y}; date +%s%3N`).trim().split('\n').pop());
          await ctx.until(() => parse(d.logcatJs(), 'info').some((e) => e.ev === 'cond:drawn' || e.ev === 'cond:render'), { ms: 20_000, what: 'the Conditions view opened (cond:render)' });
          opened = true;
          await ctx.until(() => parse(d.logcatJs(), 'info').some((e) => e.ev === 'cond:drawn'), { ms: 30_000, what: 'the reading and chart drawn (cond:drawn)' });
          await ctx.until(() => parse(d.logcatJs(), 'open').length > 0, { ms: 20_000, soft: true, what: 'the tap\'s [open] trace' });
          await ctx.timer(1500, 'what lands just after (stalls, work) is in the log');
          const t = tapTimes(d.logcatJs(), tappedAt);
          rows.push({ case: c.id, tap: i, ...t });
          keep();
          return `seen ${t.seen} ms · drawn ${t.drawn} ms (station ${t.station ?? 'none'}) · shown ${t.shown} · press ${t.press} · open ${JSON.stringify(t.open)} · render ${t.render}, section ${t.section}, measures ${t.measures}, place ${t.place}, parts ${t.parts}, days ${t.days}, panel ${t.panel}, view ${t.view}, settled ${t.settled}, reading ${t.reading}, known ${t.known}, chart ${t.chart} · hold ${t.hold.join(',') || '-'} · stalls ${t.stalls.join(',') || '-'} · work ${t.work.join('; ') || '-'}`;
        });
        if (opened) { d.sh('input keyevent 4'); await ctx.timer(2500, 'Back to the map'); }
      }
      await ctx.step(`${c.id}: back to Rules`, async () => { ctx.flow('tab', { TAB: 'Rules' }); await ctx.timer(1500, 'the tab switch'); }, { shot: false });
    }
  },
};
