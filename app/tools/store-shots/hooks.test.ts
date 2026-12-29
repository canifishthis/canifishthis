// (T1567, owner 2026-12-14: "can we have tests that make sure if ui gets changed that will effect shots the agent will know to
// update the shots script?") THE STORE SCRIPTS' HOOKS STILL EXIST IN THE APP. The store pictures (test-bed scenario
// `store-shots`) and the store video (store-video/drive.mjs) drive the real app by test ids, tab names and words on buttons. A
// UI change that renames or drops one breaks them silently: nobody runs them until a release, then every scene fails at once
// (12-14: 11 of 12 scenes). This test reads every hook out of those scripts, out of the shared test-bed steps they call and out
// of the Maestro flows they run, and finds each one in the app's source. It runs with every PR (the logic tier).
//
// It fails naming the hook and the script that uses it. Then: update that script to the new id or words (and the scene's
// picture check), or, when the screen itself is gone, ask the owner what the store scene should show instead.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const TOOLS = path.resolve(__dirname, '..'), APP = path.resolve(TOOLS, '..');

/** the scripts that drive the app for the store, and the shared test-bed steps they call */
const SCRIPTS = [
  'testbed/lib/store-shots.mjs', 'testbed/scenarios/store-shots.mjs',
  'store-video/drive.mjs', 'store-video/checks.mjs',
  'testbed/scenarios/spots.mjs', 'testbed/scenarios/common.mjs', 'testbed/scenarios/regs-open.mjs', 'testbed/lib/app-words.mjs',
];
/** words that are not the app's: Android's own location prompt and photo picker, and the text the scripts type themselves */
const NOT_THE_APP = new Set(['While using the app', 'Allow', 'Recent', 'Dismiss', '(Done|Add|Select)( ?\\\\(\\\\d+\\\\))?', 'edited offline by the test bed',
  // Android's notification prompt and home screen, uiautomator's own output, and the app's log tags (not words on screen)
  'send you notifications', 'dumped to', '(At a glance|Google search)$', '[(shown|failure|open)] |Unhandled promise rejection']);
/** hooks known to be broken, each with the ticket that fixes it. The test fails when an entry is no longer used (drop it then)
 *  or exists again (drop it then too): the list cannot go stale. */
const KNOWN_BROKEN: Record<string, string> = {
};

type Hook = { kind: 'id' | 'word'; value: string; from: string };

function hooksOf(file: string, text: string): Hook[] {
  const out: Hook[] = [], add = (kind: Hook['kind'], value: string) => out.push({ kind, value, from: file });
  if (file.endsWith('.yaml')) {
    for (const m of text.matchAll(/\bid: "([^"$]+)"/g)) add('id', m[1]);
    for (const m of text.matchAll(/\btext: "([^"$]+)"/g)) add('word', m[1]);
    return out;
  }
  const code = text.replace(/^\s*\/\/.*$/gm, '');      // not the comments
  // (review) an id may hold an escaped dot (`option-ground\\.map`: Maestro's id is a regex), read as the plain dot
  for (const m of code.matchAll(/(?:ID: |hasId\(|need\(ctx, |byId\(\w+, |\.id === )'([a-z0-9-]+(?:\\\\\.[a-z0-9-]+)*)'/g)) add('id', m[1].replace(/\\\\\./g, '.'));
  for (const m of code.matchAll(/resource-id="([a-z0-9-]+)"/g)) add('id', m[1]);
  for (const m of code.matchAll(/(?:TAB|TEXT): '([^']+)'/g)) add('word', m[1]);
  // words read off the screen's nodes: `n.desc === 'Previous month'`, `n.text === 'Done'`, and regexes tested on a node's words
  // or on any word of the screen, `/^Colour by salmon/.test(n.desc)`, `/half of years/.test(t)`, `/^Where do you park/.test(w)` (12-14: the video's mode buttons
  // were renamed and the first version of this test, reading only ids and Maestro words, did not see it)
  for (const m of code.matchAll(/\.(?:desc|text) === '([^'$]+)'/g)) add('word', m[1]);
  for (const m of code.matchAll(/\/\^?((?:[^/\\\n]|\\.)+?)\/[a-z]*\.test\(\w+(?:\.desc|\.text)?\)/g)) add('word', m[1].replace(/\\(.)/g, '$1'));
  return out;
}

/** the flows those scripts run (`ctx.flow('name'`, `h.flow('name'`), from the test bed's folder */
function flowsOf(text: string): string[] {
  const names = new Set([...text.matchAll(/(?:\.flow|ownFlow)\('([a-z0-9-]+)'/g)].map((m) => m[1]));
  return [...names].flatMap((n) => ['testbed/flows'].map((d) => `${d}/${n}.yaml`)).filter((f) => fs.existsSync(path.join(TOOLS, f)));
}

function appSource(): string {
  const parts: string[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name.startsWith('.') || e.name === '__tests__') continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(tsx?|json)$/.test(e.name) && !/\.test\.|\.render\.test\./.test(e.name)) parts.push(fs.readFileSync(p, 'utf8'));
    }
  };
  for (const d of ['apps/mobile', 'packages']) if (fs.existsSync(path.join(APP, d))) walk(path.join(APP, d));
  return parts.join('\n');
}

/** an id is found as a string literal, or as a template whose built part is the last one AND that last part is a quoted word
 *  in the source: `water-view-${v}` with "regs" holds water-view-regs, `menu-${r.key}` with "delete" holds menu-delete */
function idFound(src: string, id: string): boolean {
  if (src.includes(`"${id}"`) || src.includes(`'${id}'`) || src.includes('`' + id + '`')) return true;
  const i = id.lastIndexOf('-'), tail = id.slice(i + 1);
  return i > 0 && src.includes('`' + id.slice(0, i + 1) + '${') && (/^\d+$/.test(tail) || src.includes(`"${tail}"`) || src.includes(`'${tail}'`));
}
/** a word is a regex in the scripts (`Choose layers.*`, `.*Offline and updates.*`, `MORE|More`): its fixed part must be in the
 *  source; with choices, one of them */
const fixedPart = (w: string) => w.replace(/^\^|\$$/g, '').replace(/^\d+ /, '').replace(/\.\*/g, ' ').replace(/\\/g, '').split(/[([]/)[0].replace(/\s+/g, ' ').replace(/[:?\s]+$/, '').trim();
function wordFound(src: string, w: string): boolean {
  if (/^[^()[\]]*\|/.test(w)) return w.split('|').some((c) => wordFound(src, c));
  const group = /^\(([^()]*\|[^()]*)\)\$?$/.exec(w);       // one group of choices, `(✓ ?Open|✕ ?Closed|^Open$)`
  if (group) return group[1].split('|').some((c) => wordFound(src, c));
  // a wildcard inside (`The app cannot show the .* here`) is the app's own \${…}: each fixed piece must be in the source
  const pieces = w.replace(/^\^|\$$/g, '').split('.*').map(fixedPart).filter((p) => p.length > 1);
  return pieces.length > 0 && pieces.every((p) => src.includes(p));
}

describe('the store scripts\' hooks still exist in the app (T1567)', () => {
  const src = appSource();
  const files = SCRIPTS.flatMap((f) => [f, ...flowsOf(fs.readFileSync(path.join(TOOLS, f), 'utf8'))]);
  const hooks = [...new Map([...new Set(files)].flatMap((f) => hooksOf(f, fs.readFileSync(path.join(TOOLS, f), 'utf8')))
    .map((h) => [`${h.kind} ${h.value}`, h])).values()];

  it('reads a real number of hooks (the pattern did not silently stop matching)', () => {
    expect(hooks.filter((h) => h.kind === 'id').length).toBeGreaterThan(25);
    expect(hooks.filter((h) => h.kind === 'word').length).toBeGreaterThan(10);
  });

  it('every test id and every word the store scripts press or wait for is in the app\'s source', () => {
    const missing = hooks
      .filter((h) => !(h.kind === 'word' && NOT_THE_APP.has(h.value)) && !KNOWN_BROKEN[`${h.kind} ${h.value}`])
      .filter((h) => (h.kind === 'id' ? !idFound(src, h.value) : !wordFound(src, h.value)))
      .map((h) => `  ${h.kind} "${h.value}" (used by app/tools/${h.from})`);
    expect(missing, `The app no longer has these, but the store pictures / store video still use them. A UI change renamed or
dropped them: update the script named (and its scene's picture check) to the new id or words, or, when the screen itself is
gone, ask the owner what that store scene should show now. Then run the store set on an emulator (T1567).\n${missing.join('\n')}\n`).toEqual([]);
  });

  it('the known-broken list is not stale', () => {
    const used = new Set(hooks.map((h) => `${h.kind} ${h.value}`));
    for (const [k, why] of Object.entries(KNOWN_BROKEN)) {
      expect(used.has(k), `${k} is no longer used by the store scripts: drop it from KNOWN_BROKEN (${why})`).toBe(true);
      const [kind, value] = k.split(' ');
      expect(kind === 'id' ? idFound(src, value) : wordFound(src, value), `${k} is in the app again: drop it from KNOWN_BROKEN (${why})`).toBe(false);
    }
  });
});
