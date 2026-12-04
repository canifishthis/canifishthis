#!/usr/bin/env node
/**
 * THE UI CONTRACT GATE (T1395, UI-SPEC section 7): `pnpm ui`.
 *
 * Walks the non-test source of `packages/ui-native/src` and `packages/map/src` and counts what the UI contract refuses
 * (U1-U10 below). The code is not clean today, so EVERY rule is a RATCHET: `tools/ui-contract.allow.json` holds a per-file,
 * per-rule count that may only go DOWN.
 *   - a file above its allowance fails (a new offence), and its lines are printed with a one-line fix hint;
 *   - a file below its allowance fails too: run `node tools/check-ui.mjs --update` so the ratchet tightens;
 *   - `--update` rewrites the counts and REFUSES to raise one (a file or rule with no entry has an allowance of 0; only an
 *     empty allow file may be filled from scratch, the first run).
 * Each allow entry carries a `reason`, as `knip.jsonc` does.
 *
 * Heuristics, not a parser: lines are read after `stripComments` (shared with check-colours). U9 is deliberately light
 * (the a11y walk, tools/a11y-walk.mjs, is the real check).
 */
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from "node:fs";
import { join, relative, basename } from "node:path";
import { stripComments } from "./check-colours.mjs";

const root = new URL("..", import.meta.url).pathname;
export const ALLOW_FILE = "tools/ui-contract.allow.json";
const ROOTS = ["packages/ui-native/src", "packages/map/src"];
const SKIP_DIR = new Set(["node_modules", "dist", ".expo", "android", "ios", "web-build"]);

export const RULES = {
  U1: "Icon size must be 16, 20 or 24: use one of those (or a shared Icon size token).",
  U2: "strokeWidth belongs in icons.tsx: use the Icon part, or a named stroke constant for a chart.",
  U3: "Spacing must be on the scale (SPACE / GUTTER: 0, 4, 8, 12, 16, 24, 32, 48): use a SPACE token.",
  U4: "No literal fontSize outside type.ts, and TYPE.pill / TYPE.chip only in Badge.tsx: use a TYPE entry or the Badge.",
  U5: "Legend and key words: no numberOfLines (LABEL_PROPS for control labels only) and LEGEND_TEXT for the size.",
  U6: "No dashed border except the data dashes of UI-SPEC 6.4: use a solid `line` border (opacity 0.45 for disabled).",
  U7: "No typed chevron glyph in a string (> < › ‹ ▼ ▲) and no round() on a swatch: use the Icon chevron / a square swatch.",
  U8: "One key surface: MapKey.tsx (MapKeyChip + MapKeyCard); do not build a second key card or LegendStrip.",
  U9: "A Pressable needs hitProps or minHeight 44 (MIN_HIT).",
  U10: "Map edges are MAP_EDGE / GUTTER: no typed 8, 10 or 14 for top / left / right / bottom.",
};

/** Spacing values on the scale, and the extra ones only Badge.tsx may use (UI-SPEC 1, 6.3). */
const SCALE = new Set([0, 4, 8, 12, 16, 24, 32, 48]);
const BADGE_EXTRA = new Set([1, 2, 6]);
/** Files that may carry data dashes (UI-SPEC 6.4): forecast tiles, the upstream route, the gear edge, the chart shore. */
export const DASH_DATA = new Set(["ForecastRow.tsx", "ConditionsKey.tsx", "DonorMap.tsx", "RulesFoot.tsx", "DepthBandKey.tsx"]);
const KEY_FILE = /(Key|Legend)/;

const lineOf = (code, idx) => code.slice(0, idx).split("\n").length;
const trim = (s) => s.trim().replace(/\s+/g, " ").slice(0, 100);

/** Every UI-contract offence in one file's text: `[{rule, line, text}]`. `rel` is the app-relative path. */
export function findUi(src, rel = "packages/ui-native/src/x.tsx") {
  const code = stripComments(src);
  const name = basename(rel);
  const hits = [];
  const add = (rule, line, text) => hits.push({ rule, line, text: trim(text) });
  const lines = code.split("\n");

  // U1: <Icon ... size={n}> with a numeric literal off the set.
  for (const m of code.matchAll(/<Icon\b[^>]*?\bsize=\{\s*(-?\d+(?:\.\d+)?)\s*\}/g))
    if (![16, 20, 24].includes(Number(m[1]))) add("U1", lineOf(code, m.index), m[0].replace(/\s+/g, " "));

  lines.forEach((line, i) => {
    const n = i + 1;
    // U2
    if (name !== "icons.tsx" && /\bstrokeWidth\s*[=:]/.test(line)) add("U2", n, line);
    // U3
    for (const m of line.matchAll(/\b(?:padding|margin)(?:Top|Bottom|Left|Right|Horizontal|Vertical|Start|End)?\s*:\s*(-?\d+(?:\.\d+)?)(?![\d.]|\s*[*+/-])|\b(?:gap|rowGap|columnGap)\s*:\s*(-?\d+(?:\.\d+)?)(?![\d.]|\s*[*+/-])/g)) {
      const v = Number(m[1] ?? m[2]);
      if (!SCALE.has(v) && !(name === "Badge.tsx" && BADGE_EXTRA.has(v))) add("U3", n, m[0]);
    }
    // U4
    if (name !== "type.ts" && /\bfontSize\s*:\s*-?\d/.test(line)) add("U4", n, line);
    if (name !== "Badge.tsx" && /\bTYPE\.(?:pill|chip)\b/.test(line)) add("U4", n, line);
    // U5
    if (KEY_FILE.test(name) || name === "Chrome.tsx") {
      if (/\bnumberOfLines\b/.test(line)) add("U5", n, line);
      if (/\bfontSize\s*:/.test(line) && !/LEGEND_TEXT/.test(line)) add("U5", n, line);
    }
    // U6
    if (/\bborderStyle\s*:\s*["'`]dashed["'`]/.test(line) && !DASH_DATA.has(name)) add("U6", n, line);
    // U7: a chevron glyph typed in a quoted string, a lone > or < string, or JSX text that is only a glyph.
    for (const m of line.matchAll(/(["'`])((?:\\.|(?!\1).)*)\1/g)) {
      const s = m[2];
      if (/[›‹▼▲]/.test(s) || /^\s*[<>]\s*$/.test(s)) add("U7", n, m[0]);
    }
    if (/>\s*[›‹▼▲]\s*</.test(line)) add("U7", n, line);
    if (/(?<!Math\.)\bround\(/.test(line) && /swatch|dot|\bkey|legend/i.test(lines.slice(Math.max(0, i - 6), i + 1).join(" "))) add("U7", n, line);
    // U8
    if (name !== "MapKey.tsx" && !/^\s*(?:import|export)\b/.test(line) && (/\bLegendStrip\b/.test(line) || /\b(?:function|const)\s+\w*KeyCard\b/.test(line))) add("U8", n, line);
    // U10
    if (/\b(?:top|left|right|bottom)\s*:\s*(?:8|10|14)(?![\d.])/.test(line) || /\bconst\s+\w*(?:EDGE|RIGHT|LEFT)\w*\s*=\s*(?:8|10|14)\b/.test(line)) add("U10", n, line);
    // U9 (light): a Pressable whose next 12 lines never name hitProps / MIN_HIT / 44.
    if (/<Pressable\b/.test(line) && !/hitProps|MIN_HIT|\b44\b/.test(lines.slice(i, i + 12).join("\n"))) add("U9", n, line);
  });
  return hits.sort((a, b) => a.line - b.line);
}

/** Counts `{ file: { rule: n } }` from a hit list `[{file, rule}]`. */
export function countsOf(hits) {
  const out = {};
  for (const h of hits) {
    out[h.file] ??= {};
    out[h.file][h.rule] = (out[h.file][h.rule] ?? 0) + 1;
  }
  return out;
}

const allowed = (allow, file, rule) => allow.files?.[file]?.[rule]?.count ?? 0;

/** Compare actual counts with the allowance: `{over: [{file,rule,have,allowed}], under: [...]}`. */
export function compare(allow, counts) {
  const over = [], under = [];
  const keys = new Set();
  for (const f of Object.keys(allow.files ?? {})) for (const r of Object.keys(allow.files[f])) keys.add(`${f}\t${r}`);
  for (const f of Object.keys(counts)) for (const r of Object.keys(counts[f])) keys.add(`${f}\t${r}`);
  for (const k of [...keys].sort()) {
    const [file, rule] = k.split("\t");
    const have = counts[file]?.[rule] ?? 0, cap = allowed(allow, file, rule);
    if (have > cap) over.push({ file, rule, have, allowed: cap });
    else if (have < cap) under.push({ file, rule, have, allowed: cap });
  }
  return { over, under };
}

/**
 * The allow file after `--update`: counts rewritten, a zero entry dropped, each kept entry's reason retained (a new one gets
 * `reasons[rule]`). REFUSES to raise: returns `{error}` when any count is above its allowance — except from an allow file
 * with no entries at all (the first run).
 */
export function updateAllow(allow, counts, reasons) {
  const bootstrap = Object.keys(allow.files ?? {}).length === 0;
  const { over } = compare(allow, counts);
  if (over.length && !bootstrap)
    return { error: over.map((o) => `${o.file} ${o.rule}: ${o.have} > ${o.allowed}`) };
  const files = {};
  for (const f of Object.keys(counts).sort())
    for (const r of Object.keys(counts[f]).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))) {
      files[f] ??= {};
      files[f][r] = { count: counts[f][r], reason: allow.files?.[f]?.[r]?.reason ?? reasons[r] };
    }
  return { allow: { ...allow, files } };
}

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIR.has(name) || name.startsWith(".")) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (/\.(tsx?|mjs)$/.test(name)) yield p;
  }
}
/** Non-test source: no `*.test.*`, `*.d.ts`, or a `testing` folder. */
export const isUiSource = (rel) => !/\.test\.[a-z]+$/.test(rel) && !rel.endsWith(".d.ts") && !/(^|\/)(testing|__tests__)\//.test(rel);

/** Every offence across the two packages: `[{file, rule, line, text}]`. */
export function scan() {
  const out = [];
  for (const r of ROOTS)
    for (const p of walk(join(root, r))) {
      const rel = relative(root, p);
      if (!isUiSource(rel)) continue;
      for (const h of findUi(readFileSync(p, "utf8"), rel)) out.push({ file: rel, ...h });
    }
  return out;
}

const DEFAULT_REASONS = {
  U1: "before T1401: an Icon size off 16/20/24; moves in the UI sweep",
  U2: "before T1401: a typed stroke width (charts and swatches keep named constants); moves in the UI sweep",
  U3: "before T1401: off-grid spacing; moves in the UI sweep",
  U4: "before T1401: a literal fontSize or a TYPE.pill / TYPE.chip use outside Badge; moves in the UI sweep",
  U5: "before T1401: a key or legend with numberOfLines or a size other than LEGEND_TEXT; moves in the UI sweep",
  U6: "before T1401: a dashed border that is not data; moves in the UI sweep",
  U7: "before T1401: a typed chevron glyph or a rounded swatch; moves in the UI sweep",
  U8: "before T1401: a second key surface; folds into MapKey in the UI sweep",
  U9: "before T1401: a Pressable with no visible hitProps / 44 (the a11y walk is the real check); moves in the UI sweep",
  U10: "before T1401: a typed map edge (8, 10, 14); becomes MAP_EDGE in the UI sweep",
};

const readAllow = () => existsSync(join(root, ALLOW_FILE)) ? JSON.parse(readFileSync(join(root, ALLOW_FILE), "utf8"))
  : { _about: "", files: {} };

const ABOUT = "UI contract ratchet (tools/check-ui.mjs, UI-SPEC 7). Per file and rule, the most offences allowed; a count may only go " +
  "DOWN (`node tools/check-ui.mjs --update` refuses to raise one). Each entry has a `reason`; at generation the reason is one " +
  "line per rule (the same for every file), to be sharpened or removed as the sweep clears the entry.";

if (import.meta.url === `file://${process.argv[1]}`) {
  const hits = scan();
  const counts = countsOf(hits);
  const allow = readAllow();
  if (process.argv.includes("--update")) {
    const res = updateAllow(allow, counts, DEFAULT_REASONS);
    if (res.error) {
      for (const e of res.error) console.error(`  ${e}`);
      console.error("✗ ui: --update refuses to raise a count. Fix the new offence(s) instead.");
      process.exit(1);
    }
    writeFileSync(join(root, ALLOW_FILE), JSON.stringify({ ...res.allow, _about: ABOUT }, null, 2) + "\n");
    console.log(`✓ ui: allow file updated (${Object.keys(res.allow.files).length} files)`);
  } else {
    const { over, under } = compare(allow, counts);
    if (over.length) {
      for (const o of over) {
        console.error(`  ${o.file}  ${o.rule}: ${o.have} (allowed ${o.allowed})`);
        for (const h of hits.filter((x) => x.file === o.file && x.rule === o.rule)) console.error(`    ${o.file}:${h.line}  ${h.text}`);
        console.error(`    fix: ${RULES[o.rule]}`);
      }
      console.error(`✗ ${over.length} UI rule count(s) above the allowance (tools/ui-contract.allow.json).`);
    }
    if (under.length) {
      for (const u of under) console.error(`  ${u.file}  ${u.rule}: ${u.have} (allowed ${u.allowed})`);
      console.error(`✗ ${under.length} count(s) below the allowance: run \`node tools/check-ui.mjs --update\` to tighten the ratchet.`);
    }
    if (over.length || under.length) process.exit(1);
    console.log(`✓ ui: ${hits.length} known offences, none new (ratchet: ${Object.keys(allow.files ?? {}).length} files)`);
  }
}
