// (T1590) THE APP'S STORAGE PEAK DURING AN UPDATE. A shell loop on the phone (run as root, so `du` can read /data/data) writes
// one line a second to a file there: `S <epoch> <data> <cache> <code_cache> <ext> <app> <release> <bg>` in kB (du's 1024-byte
// units), and the scenario writes `M <epoch> <label>` lines between the phases. Nothing runs on this machine while the update
// downloads, so the sampling cannot slow it. `parsePeak` turns the file into per-phase maxima and the overall peak.
//   data = /data/data/<app> (whole), cache + code_cache = the two Android counts as cache, ext = /sdcard/Android/data/<app>,
//   app = the installed APK folder, release = <data>/files/release, bg = <ext>/files/bg-download (a download in flight).
// User data (Android's Storage page) = data - cache - code_cache + ext; total = app + user data + cache.

export const LOG = '/data/local/tmp/peak.log';
export const SCRIPT = '/data/local/tmp/peak.sh';

/** The sampler's shell script for package `app`, one sample every `sec` seconds, appended to LOG. */
export function samplerScript(app, sec = 1) {
  const d = `/data/data/${app}`, e = `/sdcard/Android/data/${app}`;
  return `kb() { set -- $(du -sk "$1" 2>/dev/null); echo \${1:-0}; }
while :; do
  echo "S $(date +%s) $(kb ${d}) $(kb ${d}/cache) $(kb ${d}/code_cache) $(kb ${e}) $(kb "$(ls -d /data/app/*/${app}-* 2>/dev/null | head -1)") $(kb ${d}/files/release) $(kb ${e}/files/bg-download)" >> ${LOG}
  sleep ${sec}
done
`;
}

const COLS = ['t', 'data', 'cache', 'cc', 'ext', 'app', 'release', 'bg'];

/** One sample line as numbers plus Android's split: { t, app, user, cache, ext, release, bg, total } (kB). */
export function sampleOf(line) {
  const p = line.trim().split(/\s+/);
  if (p[0] !== 'S' || p.length !== COLS.length + 1 || p.slice(1).some((x) => !/^\d+$/.test(x)))
    throw new Error(`peak log: not a sample line: ${line}`);
  const s = Object.fromEntries(COLS.map((c, i) => [c, Number(p[i + 1])]));
  const cache = s.cache + s.cc, user = s.data - cache + s.ext;
  return { t: s.t, app: s.app, user, cache, ext: s.ext, release: s.release, bg: s.bg, total: s.app + user + cache };
}

/** The log as phases: [{ label, t, samples[], last, max }] in order, `max` the biggest-total sample, `last` the settled one. */
export function parsePeak(text) {
  const phases = [{ label: '(before the first mark)', t: 0, samples: [] }];
  for (const line of text.split('\n').map((l) => l.trim()).filter(Boolean)) {
    if (line[0] === 'M') {
      const m = /^M (\d+) (.+)$/.exec(line);
      if (!m) throw new Error(`peak log: not a mark line: ${line}`);
      phases.push({ label: m[2], t: Number(m[1]), samples: [] });
    } else phases.at(-1).samples.push(sampleOf(line));
  }
  return phases.filter((p) => p.samples.length || p.t).map((p) => ({
    ...p, last: p.samples.at(-1) ?? null,
    max: p.samples.reduce((a, s) => (!a || s.total > a.total ? s : a), null),
  }));
}

/** The biggest sample over every phase, with the phase's label and its seconds after the mark. */
export function overallPeak(phases) {
  let best = null;
  for (const p of phases) if (p.max && (!best || p.max.total > best.sample.total)) best = { label: p.label, sample: p.max, after: p.max.t - p.t };
  return best;
}
