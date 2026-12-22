// the shards' stylesheet parts merged as build.ts does, and held rule by rule to the one-machine build's sheet
import fs from "node:fs"; import path from "node:path";
const [partsDir, oneSheetDir, outDir] = process.argv.slice(2);
const { makeRunner } = await import("../../app/tools/seo/runner.mjs");
const r = await makeRunner(); const { paneCss } = await r.run(`${r.app}tools/seo/pane.tsx`);
const all = fs.readdirSync(partsDir).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(fs.readFileSync(path.join(partsDir, f), "utf8")));
const parts = all.flatMap((x) => x.parts), css = paneCss(all[0].fonts, parts);
const sheet = (d) => { const f = fs.readdirSync(path.join(d, "assets")).filter((n) => /^pane\..*\.css$/.test(n)); if (f.length !== 1) throw new Error(`${d}: ${f}`); return [f[0], fs.readFileSync(path.join(d, "assets", f[0]), "utf8")]; };
const [nameA, a] = sheet(oneSheetDir), [nameB] = sheet(outDir);
const rules = (s) => { let g = ""; return s.split("\n").map((l) => { const m = /^\[stylesheet-group/.exec(l); if (m) g = l; return `${g}|${l}`; }).sort().join("\n"); };
console.log(`stylesheet: name one-machine ${nameA}, split ${nameB}; ${a.length} B and ${css.length} B; byte-identical ${a === css}; same rules in the same groups ${rules(a) === rules(css)}; unmerged ${parts.flatMap((p) => p.unmerged).length}`);
fs.writeFileSync(path.join(outDir, "assets", nameB), css); await r.close(); process.exit(0);
