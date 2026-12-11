// (T1493 D1) THE PR COMMENT phone-shot posts. Pure: `commentBody(info)` -> markdown; the marker line lets a re-run edit
// the same comment. No token, no path of this machine: only titles, links (staging R2) and numbers.
export const MARKER = '<!-- phone-shot -->';

const secs = (ms) => `${Math.round(ms / 1000)} s`;

/**
 * info: { sha, build (stamp line), mode ('full' | 'js-only'), result ('pass'|'fail'), crashes: string[],
 *         timesMs: { build, run, upload }, shots: [{ title, url, result }], video: url|null, steps: [{title,result,error}] }
 */
export function commentBody(info) {
  const t = info.timesMs ?? {};
  const out = [MARKER, `### Phone shots: ${info.result === 'pass' ? 'pass' : 'FAIL'} (${info.sha.slice(0, 7)}, ${info.mode} build)`, ''];
  out.push(`Build: ${info.build}`);
  out.push(`Wall time: build ${t.build != null ? secs(t.build) : 'n/a'}, scenario ${t.run != null ? secs(t.run) : 'n/a'}, upload ${t.upload != null ? secs(t.upload) : 'n/a'}.`);
  out.push(`Native crash or ANR in logcat: ${info.crashes?.length ? 'YES' : 'none'}.`);
  for (const c of info.crashes ?? []) out.push(`- \`${c.replace(/`/g, "'")}\``);
  const bad = (info.steps ?? []).filter((s) => s.result === 'fail');
  for (const s of bad) out.push(`- failed step: ${s.title}: ${String(s.error ?? '').slice(0, 200)}`);
  out.push('');
  if (info.video) out.push(`Video (about 1 min): [phone-shot.mp4](${info.video})`, '');
  if (info.shots?.length) {
    out.push('| | |', '|---|---|');
    for (let i = 0; i < info.shots.length; i += 2) {
      const cell = (s) => (s ? `${s.title}<br><img src="${s.url}" width="240">` : '');
      out.push(`| ${cell(info.shots[i])} | ${cell(info.shots[i + 1])} |`);
    }
    out.push('');
  }
  out.push('<sub>Staging R2, kept 14 days. Fixed scenario `phone-shot` (app/tools/testbed/scenarios/phone-shot.mjs).</sub>');
  return out.join('\n') + '\n';
}
