/**
 * (T1515 PROPOSAL, 0.12.1 lane P3; owner 2026-12-09: "Very high and high look too similar in dakr mode too") THE DARK THEME'S
 * HIGH / VERY HIGH COLOURS, tried from the address. Web dev build only: `?f5=2F6FE0&f7=F4F0FF` (hex, no #) changes the dark
 * `color.flow.f5` (High) and `color.flow.f7` (Very high) once at start, so the map, the key, the forecast tiles and the charts
 * (one source of the colours, W46) all show it. No such key, no change. The colour gate allows no colour literal outside the
 * palette files, so the options live in the address and in the question, never in this source. The proposal branch is never
 * merged: the owner's pick goes into `themes/dark.json` and this file is deleted.
 */
export function applyDevColours(themes: Record<string, Record<string, string | number | number[]>>): void {
  try {
    const q = new URLSearchParams(globalThis.location?.search ?? "");
    for (const [key, token] of [["f5", "color.flow.f5"], ["f7", "color.flow.f7"]] as const) {
      const v = q.get(key);
      if (v && /^[0-9a-f]{6}$/i.test(v) && themes.dark) themes.dark[token] = `#${v}`;
    }
  } catch { /* no location: the shipped colours */ }
}
