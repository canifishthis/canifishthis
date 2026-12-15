// (T1524) THE SPEED REPORT'S ARITHMETIC: the speed bench's numbers (`scenarios/speed.mjs` -> speed.json, `scenarios/tab-times.mjs`
// -> tab-times.json, (T1569) `scenarios/cond-open.mjs` -> cond-open.json, (T1576) `scenarios/storage.mjs` storage-size -> storage.json)
// as named metrics, each checked against a sanity range, its spread over repeats, and compared with the
// last release's. Owner 2026-12-11: "10% everywhere ... need to make sure our speeds actually make sense too".
//
//   - a metric is { id, label, unit, better: 'lower'|'higher', samples, value (the median), spread, min, max }
//   - SANITY: a number outside its range (a 0 ms cold start, a frame shorter than the screen's refresh, fps over the refresh,
//     NaN) is NONSENSE: the report fails, it never compares nonsense
//   - SPREAD: (max - min) / median over a metric's repeats; wider than the margin, this metric gets no verdict ("noisy")
//   - VERDICT against the previous report: worse by more than the margin = SLOWER (flagged), better by more = faster, else same
// Pure functions: no device, no network (speed-report.mjs does the reading and the publishing).

/** Owner 2026-12-11: "10% everywhere" (T1154, T1376, T733). */
export const MARGIN = 0.10;
export const FORMAT = 'speed-report/1';

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  if (!s.length) return NaN;
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const r1 = (x) => (Number.isFinite(x) ? Math.round(x * 10) / 10 : x);

/** Spread of the samples: (max - min) / median; 0 for one sample. */
export function spreadOf(samples) {
  if (samples.length < 2) return 0;
  const m = median(samples);
  if (!(m > 0)) return samples.every((x) => x === samples[0]) ? 0 : Infinity;
  return (Math.max(...samples) - Math.min(...samples)) / m;
}

/** `floor`: the smallest value that means anything (a stall is 50 ms or none): a change is measured against at least it */
function metric(id, label, unit, better, samples, [min, max], floor = 0) {
  const value = median(samples);
  const spread = floor && Math.max(...samples) < floor ? 0 : spreadOf(samples.map((x) => Math.max(x, floor)));
  return { id, label, unit, better, samples: samples.map(r1), value: r1(value), spread: Math.round(spread * 1000) / 1000, min, max, floor };
}

/**
 * The metrics of one bench run. `speed`: speed.json; `tabs`: tab-times.json's rows; `cond`: cond-open.json's rows; `storage`:
 * storage.json's readings, the last one counted (each null
 * when it did not run). Every range is in the metric's unit; frame ranges use the device's refresh (`speed.device.refreshHz`, else 60).
 */
export function metricsOf(speed, tabs, cond = null, storage = null) {
  const out = [];
  const hz = Number(speed?.device?.refreshHz) > 0 ? Number(speed.device.refreshHz) : 60;
  const frameFloor = Math.round((1000 / hz) * 0.9 * 10) / 10;           // 10 % under one refresh: timer jitter, no more
  // the screen's refresh rate is what the frame ranges stand on: a run that did not read it fails the sanity check (NaN)
  out.push(metric('device.refresh', 'The bench screen\'s refresh rate (a change = another device, not a speed)', 'Hz', 'higher',
                  [Number(speed?.device?.refreshHz) > 0 ? Number(speed.device.refreshHz) : NaN], [30, 240]));
  const cold = speed?.cold ?? [];
  out.push(metric('cold.activity', 'Cold start: launch to the first screen drawn', 'ms', 'lower', cold.map((c) => c.activityMs), [100, 60_000]));
  out.push(metric('cold.map', 'Cold start: launch to the map settled with every tile in', 'ms', 'lower', cold.map((c) => c.mapSettledMs), [200, 120_000]));
  out.push(metric('memory.peak', 'Memory peak (total PSS)', 'MB', 'lower', [speed?.memPeakMb], [50, 4000]));
  for (const [key, p] of Object.entries(speed?.pan ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
    const reps = p.reps ?? [];
    const where = `${p.arm}, z${p.zoom}`;
    out.push(metric(`pan.${key}.p50`, `Pan ${where}: median frame time`, 'ms', 'lower', reps.map((x) => x.p50), [frameFloor, 1000]));
    out.push(metric(`pan.${key}.p95`, `Pan ${where}: 95th percentile frame time`, 'ms', 'lower', reps.map((x) => x.p95), [frameFloor, 2000]));
    out.push(metric(`pan.${key}.fps`, `Pan ${where}: frames per second while moving`, 'fps', 'higher', reps.map((x) => x.fps), [1, hz * 1.05]));
  }
  if (tabs) {
    const worst = (row) => (row.stalls?.length ? Math.max(...row.stalls) : 0);
    const first = tabs.filter((r) => /^first open: Run timing/.test(r.what));
    const warm = tabs.filter((r) => /^warm \d+: Run timing/.test(r.what));
    // (T733) a stall is a JS-thread hold of 50 ms or more (`[stall]`); 0 = none that long
    if (first.length) out.push(metric('tab.runs.first.stall', 'Run timing tab, first open: the longest screen hold', 'ms', 'lower', first.map(worst), [0, 10_000], 50));
    if (first.length) out.push(metric('tab.runs.first.colours', 'Run timing tab, first open: tap to colours drawn', 'ms', 'lower', first.map((r) => r.askedToSaid), [1, 20_000]));
    if (warm.length) out.push(metric('tab.runs.warm.stall', 'Run timing tab, warm: the longest screen hold', 'ms', 'lower', warm.map(worst), [0, 10_000], 50));
  }
  if (cond) {
    // (T1569, owner 2026-12-14: "when clicking on stelream to open conditions it is super slow") a stream tapped on the Conditions
    // map to its reading and chart drawn, per water: its first open on the process, then the warm ones. A tap that never drew is
    // NaN: nonsense, never left out
    const cases = [...new Set(cond.map((r) => r.case))].sort();
    for (const c of cases) {
      const rows = cond.filter((r) => r.case === c);
      const drawn = (r) => (typeof r.seen === 'number' ? r.seen : NaN);   // the reading and chart on screen (cond-open's `seen`)
      const first = rows.filter((r) => r.tap === 1), warm = rows.filter((r) => r.tap > 1);
      if (first.length) out.push(metric(`cond.${c}.first`, `Conditions from a map tap, ${c}, first open: tap to reading and chart on screen`, 'ms', 'lower', first.map(drawn), [1, 60_000]));
      if (warm.length) out.push(metric(`cond.${c}.warm`, `Conditions from a map tap, ${c}, warm: tap to reading and chart on screen`, 'ms', 'lower', warm.map(drawn), [1, 60_000]));
    }
  }
  if (storage) {
    // (T1576, owner 2026-12-14: the app took 714 MB on his phone) the app's size after a fresh install of the release, split
    // as Android's Storage page splits it. A size is "worse" when it grows: over the margin it is BIGGER (flagged, as SLOWER)
    const s = storage.at(-1) ?? {};
    const mb = (kb) => (typeof kb === 'number' ? (kb * 1024) / 1e6 : NaN);   // decimal MB, as Android's Storage page
    out.push(metric('storage.app', 'Size on the phone: the app itself (App size)', 'MB', 'lower', [mb(s.app_kb)], [1, 2000]));
    out.push(metric('storage.data', 'Size on the phone: user data (the release, feeds, saved areas)', 'MB', 'lower', [mb(s.data_kb)], [1, 8000]));
    out.push(metric('storage.cache', 'Size on the phone: cache', 'MB', 'lower', [mb(s.cache_kb)], [0, 8000], 10));   // a cache swings: under 10 MB is no change
    out.push(metric('storage.total', 'Size on the phone: total', 'MB', 'lower', [mb(s.total_kb)], [1, 10_000]));
  }
  return out;
}

/** Nonsense in the metrics: [{ id, why }] (empty = every number makes sense). */
export function sanity(metrics) {
  const bad = [];
  for (const m of metrics) {
    if (!m.samples.length) { bad.push({ id: m.id, why: 'no samples' }); continue; }
    for (const x of m.samples) {
      if (typeof x !== 'number' || !Number.isFinite(x)) bad.push({ id: m.id, why: `${x} is not a number` });
      else if (x < m.min || x > m.max) bad.push({ id: m.id, why: `${x} ${m.unit} is outside ${m.min}-${m.max} ${m.unit}` });
    }
  }
  return bad;
}

/**
 * Each metric against the previous report's same metric: { id, verdict: 'slower'|'faster'|'same'|'noisy'|'new', change }.
 * `change`: the relative change in the metric's bad direction (+0.2 = 20 % worse), null when there is nothing to compare.
 */
export function compare(metrics, previous, margin = MARGIN) {
  const prev = new Map((previous?.metrics ?? []).map((m) => [m.id, m]));
  const now = new Set(metrics.map((m) => m.id));
  // (T1524 review, W46) a metric the last report had and this run lacks is never dropped silently: an arm, a zoom or the
  // tab bench that stopped running is said
  const missing = [...prev.values()].filter((p) => !now.has(p.id))
    .map((p) => ({ id: p.id, verdict: 'missing', change: null, was: p.value, label: p.label, unit: p.unit }));
  return [...metrics.map((m) => {
    const p = prev.get(m.id);
    const base = Math.max(p?.value ?? NaN, m.floor ?? 0);
    if (!p || !(base > 0) || !Number.isFinite(m.value)) return { id: m.id, verdict: 'new', change: null, was: p?.value ?? null };
    const cur = Math.max(m.value, m.floor ?? 0);
    const change = (m.better === 'lower' ? cur - base : base - cur) / base;
    const noisy = m.spread > margin || (p.spread ?? 0) > margin;
    const verdict = noisy ? 'noisy' : change > margin ? 'slower' : change < -margin ? 'faster' : 'same';
    return { id: m.id, verdict, change: Math.round(change * 1000) / 1000, was: p.value };
  }), ...missing];
}

/** (T1576) a size row: its "slower" is said BIGGER */
export const isSize = (id) => id.startsWith('storage.');
const pct = (x) => (x === null || x === undefined ? '' : `${x > 0 ? '+' : ''}${Math.round(x * 1000) / 10} %`);
const SAID = { bigger: '**BIGGER**', missing: '**MISSING**: in the last report, not measured now', slower: '**SLOWER**', faster: 'faster', same: 'same', noisy: 'no verdict: spread wider than 10 %', new: 'new (nothing to compare)' };

/** The report: { json, md, slower, missing, nonsense }. `run`: { tag, build, device, previousTag }. */
export function report(run, metrics, previous, margin = MARGIN) {
  const nonsense = sanity(metrics);
  const verdicts = nonsense.length ? [] : compare(metrics, previous, margin);
  const by = new Map(verdicts.map((v) => [v.id, v]));
  const slower = verdicts.filter((v) => v.verdict === 'slower');
  const noisy = verdicts.filter((v) => v.verdict === 'noisy');
  const missing = verdicts.filter((v) => v.verdict === 'missing');
  const json = { format: FORMAT, tag: run.tag, build: run.build, device: run.device, margin, previousTag: previous ? run.previousTag : null,
                 metrics, verdicts, nonsense };
  const head = nonsense.length ? `**FAILED the sanity check**: ${nonsense.length} number(s) make no sense; nothing was compared.`
    : !previous ? `No earlier release carries a speed report: these numbers are the first baseline.`
    : (slower.length ? `**${slower.length} metric(s) more than ${margin * 100} % slower** than ${run.previousTag}.`
      : `Nothing more than ${margin * 100} % slower than ${run.previousTag}` + (noisy.length ? ` (${noisy.length} metric(s) too noisy for a verdict).` : '.'))
      + (missing.length ? ` **${missing.length} metric(s) of ${run.previousTag} not measured in this run** (missing vs previous).` : '');
  const rows = [...metrics.map((m) => {
    const v = by.get(m.id);
    const said = v ? SAID[v.verdict === 'slower' && isSize(m.id) ? 'bigger' : v.verdict] : '';
    return `| ${m.label} | ${m.value} ${m.unit} | ${m.samples.join(', ')} | ${Math.round(m.spread * 1000) / 10} % | ${v?.was ?? ''} | ${pct(v?.change)} | ${said} |`;
  }), ...missing.map((v) => `| ${v.label} | not measured | | | ${v.was} ${v.unit} | | ${SAID.missing} |`)];
  const md = [`# Speed report: ${run.tag}`, '',
    `Build: ${run.build ?? 'unknown'}  `, `Device: ${run.device ?? 'unknown'}  `,
    `Compared with: ${previous ? run.previousTag : 'none'} · margin ${margin * 100} % (owner 2026-12-11) · lower is better except fps`, '',
    head, '',
    ...(nonsense.length ? ['## Numbers that make no sense', '', ...nonsense.map((n) => `- \`${n.id}\`: ${n.why}`), ''] : []),
    '| metric | median | runs | spread | before | change | verdict |', '|---|---|---|---|---|---|---|', ...rows, '',
    'Spread is (max - min) / median over the runs; a metric whose spread is wider than the margin gets no verdict. ' +
    'Bench: `node app/tools/testbed/run.mjs tab-times speed storage-size`, then `cond-open` (T1524, T1569, T1576).', ''].join('\n');
  return { json, md, slower, missing, nonsense };
}
