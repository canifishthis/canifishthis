/**
 * Colours that must not be mistaken for each other.
 *
 * The style build already runs a ΔE guard over the MAP tokens; these are the app's own
 * palette and were outside it. The failure this exists for: a donor pin at ΔE 11 from the
 * "you are here" marker, on a map whose whole job is to say which of five pins is you.
 */
import { describe, expect, it } from "vitest";
import { CVD, DARK, GUTTER, MAP_EDGE, SPACE, FORECAST_PALE_ALPHA, flowRampStops, inkOn, laid, LIGHT, NO_ACCESS_BAND, rampColour, type Palette } from "./theme";

/** `fill` laid over `under` at `a`, as one opaque colour (what the block's tint is). */
const laidOver = (fill: string, under: string, a: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [f, u] = [p(fill), p(under)];
  return `#${f.map((c, i) => Math.round(c * a + u[i]! * (1 - a)).toString(16).padStart(2, "0")).join("")}`;
};

/** CIE L*a*b* via sRGB, matching `tools/build-style.mjs` so the two guards agree. */
function lab(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4]
    .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as
      [number, number, number];
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const X = f((r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047);
  const Y = f(r * 0.2126 + g * 0.7152 + b * 0.0722);
  const Z = f((r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883);
  return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
}

const deltaE = (a: string, b: string) => {
  const [x, y] = [lab(a), lab(b)];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};

/** The style build's own threshold, so one number governs both guards. */
const MIN_DELTA_E = 12;

describe.each([["light", LIGHT], ["dark", DARK]] as const)("%s theme", (_name, p: Palette) => {
  it("keeps every donor tone clear of the you-are-here marker", () => {
    for (const tone of p.donor)
      expect(deltaE(tone, p.accent)).toBeGreaterThanOrEqual(MIN_DELTA_E);
  });

  it("keeps the donor tones clear of each other", () => {
    // Four pins on one map, four rows in one table, matched by colour and nothing else.
    for (let i = 0; i < p.donor.length; i++)
      for (let j = i + 1; j < p.donor.length; j++)
        expect(deltaE(p.donor[i]!, p.donor[j]!)).toBeGreaterThanOrEqual(MIN_DELTA_E);
  });

  it("keeps the quiet grey clear of every live tone and of the marker", () => {
    // A gauge that is not reporting is drawn grey — the same "nothing to say" the map uses
    // for ungauged water. It must not be mistakable for a gauge that IS carrying the
    // answer, nor for the you-are-here marker standing beside it.
    for (const tone of p.donor)
      expect(deltaE(p.quiet, tone)).toBeGreaterThanOrEqual(MIN_DELTA_E);
    expect(deltaE(p.quiet, p.accent)).toBeGreaterThanOrEqual(MIN_DELTA_E);
  });

  it("keeps every donor tone readable against the card it sits on", () => {
    for (const tone of p.donor)
      expect(deltaE(tone, p.card)).toBeGreaterThanOrEqual(MIN_DELTA_E);
  });
});

/** WCAG relative-luminance contrast. */
function contrast(a: string, b: string): number {
  const L = (hex: string) => {
    const h = hex.replace("#", "");
    const [r, g, b2] = [0, 2, 4]
      .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as
        [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b2;
  };
  const [x, y] = [L(a), L(b)].sort((m, n) => n - m) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

describe.each([["light", LIGHT], ["dark", DARK], ["cvd", CVD]] as const)(
  "%s theme: the place colour", (_name, p: Palette) => {
  it("is not the you-chose-this accent, nor the live feed's", () => {
    // A town's pin stands on the same small map as a lit water; a town row sits in the
    // same list as the selected one. Both must read as a different KIND of thing.
    expect(deltaE(p.place, p.accent)).toBeGreaterThanOrEqual(MIN_DELTA_E);
    expect(deltaE(p.place, p.live)).toBeGreaterThanOrEqual(MIN_DELTA_E);
  });

  it("reads as text on the card and on the pressed row", () => {
    // The group heading is 10.5px caps in this colour — small text, so 4.5:1.
    expect(contrast(p.place, p.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.place, p.wash)).toBeGreaterThanOrEqual(4.5);
  });

  it("gives the places band a ground you can see, and every word on it 4.5:1", () => {
    // Visible against the plain list around it — that is the whole point of the band —
    // and the pressed/selected row inside it (the card) must differ from it too.
    expect(deltaE(p.placeBand, p.card)).toBeGreaterThanOrEqual(3);
    expect(deltaE(p.placeBand, p.wash)).toBeGreaterThanOrEqual(3);
    for (const [name, c] of [["ink", p.ink], ["place", p.place]] as const)
      expect(contrast(c, p.placeBand), `${name} on the band`).toBeGreaterThanOrEqual(4.5);
  });
});

describe("(T147) the no-access block's ground", () => {
  for (const [name, p] of [["light", LIGHT], ["dark", DARK], ["cvd", CVD]] as const)
    it(`is the warning amber at a glance (T165: color.ui.warning), and its words read — ${name}`, () => {
      expect([name, p.noAccessBand]).toEqual([name, laidOver(p.warning, p.card, NO_ACCESS_BAND)]);
      // seen as a tint of the card, never as plain card
      expect([name, deltaE(p.noAccessBand, p.card) >= 3]).toEqual([name, true]);
      // every word on the block is ink, its link too (bold, underlined: the dark accent falls under 4.5:1 on the band)
      expect([name, contrast(p.ink, p.noAccessBand) >= 7]).toEqual([name, true]);
      // (T1167) the in-force in-season banner and its pointer wear the same look: the amber bar is a mark beside the card,
      // held to WCAG 1.4.11's 3:1 for a graphic against the card it sits on
      expect([name, contrast(p.warning, p.card) >= 3]).toEqual([name, true]);
    });
});

describe("status colours on a row are the map's", () => {
  it("each palette's waterStatus is the map resolver's colour, theme by theme", async () => {
    const { waterStatusColour } = await import("@app/map");
    const { WATER_STATUSES } = await import("@app/core");
    const { LIGHT, DARK, CVD } = await import("./theme");
    for (const [name, p] of [["light", LIGHT], ["dark", DARK], ["cvd", CVD]] as const)
      for (const s of WATER_STATUSES) expect(p.waterStatus[s]).toBe(waterStatusColour(name, s));
  });
});

describe("(T131) a saved spot's pin is no water's colour and not the you-are-here pin", () => {
  it("its mark is ΔE-clear of every status, flow and temperature colour the maps draw, the selection, the accent " +
     "(the you-are-here and provisional pin) and its own ground, in every theme; the ground is the card", async () => {
    const { colour } = await import("@app/map");
    for (const [name, p] of [["light", LIGHT], ["dark", DARK], ["cvd", CVD]] as const) {
      const others: [string, string][] = [
        ...[p.closed, p.restricted, p.open, ...Object.values(p.waterStatus)].map((c) => ["status", c] as [string, string]),
        ...["f1", "f2", "f4", "f5", "f7"].map((f) => [f, colour(name, `color.flow.${f}`)] as [string, string]),
        ...Object.entries(p.temp), ["highlight", colour(name, "color.highlight")], ["accent", p.accent],
        ["ground", p.spot.ground]];
      for (const [what, c] of others)
        expect(deltaE(p.spot.mark, c), `${name}: spot vs ${what} ${c}`).toBeGreaterThanOrEqual(MIN_DELTA_E);
      expect([p.spot.ground, contrast(p.spot.mark, p.spot.ground) >= 4.5], name).toEqual([p.card, true]);
    }
  });
});

describe("the attention dot (sync icon, a stale source) is no water's status", () => {
  it("`attention` is ΔE-clear of every status colour on the map, in every theme; the stale badge and the sync dot draw it", async () => {
    const { freshColour } = await import("./menu/Fresh");
    for (const [name, p] of [["light", LIGHT], ["dark", DARK], ["cvd", CVD]] as const) {
      for (const s of [p.closed, p.restricted, p.open, ...Object.values(p.waterStatus)])
        expect(deltaE(p.attention, s), `${name}: attention vs ${s}`).toBeGreaterThanOrEqual(MIN_DELTA_E);
      expect(freshColour(p, "stale"), name).toBe(p.attention);
    }
  });
});

describe("(T243) every text tone reads on every ground, in every theme", () => {
  // WCAG AA for body text (4.5:1). The grounds are the four the app paints behind words; the tones are the ones drawn AS
  // TEXT (quiet, warning and attention are dots / bars, never words). `faint` failed on the wash/page/tint grounds
  // (4.05:1) and `live` (the gauge's figures) on all of them (3.7–4.3:1) before T243 moved their token values.
  for (const [name, p] of [["light", LIGHT], ["dark", DARK], ["cvd", CVD]] as const)
    it(name, () => {
      const tones = { ink: p.ink, sub: p.sub, faint: p.faint, accent: p.accent, live: p.live, place: p.place,
                      closed: p.closed, restricted: p.restricted, open: p.open };
      const grounds = { card: p.card, wash: p.wash, page: p.page, tint: p.tint };
      const bad: string[] = [];
      for (const [t, c] of Object.entries(tones))
        for (const [g, b] of Object.entries(grounds))
          if (contrast(c, b) < 4.5) bad.push(`${t} ${c} on ${g} ${b}: ${contrast(c, b).toFixed(2)}`);
      if (contrast(p.onAccent, p.accent) < 4.5) bad.push(`onAccent on accent: ${contrast(p.onAccent, p.accent).toFixed(2)}`);
      expect(bad).toEqual([]);
    });
});

describe.each([["light", LIGHT], ["dark", DARK], ["cvd", CVD]] as const)(
  "%s theme: the forecast row's tile colours (T1189)", (name, p: Palette) => {
  const stops = flowRampStops(name);
  it("(T1399, \"A: 5 flat colours\") the map's flow ramp is five FLAT colours cut at percentiles 10, 25, 75 and 90: every percentile is its band's colour, no blend", () => {
    const bandAt = (pct: number) => (pct < 10 ? "much-below" : pct < 25 ? "below" : pct < 75 ? "normal" : pct < 90 ? "above" : "much-above") as keyof typeof p.band;
    for (let i = 0; i <= 1000; i++) {
      const pct = i / 10;
      // the map's stops pair each cut 0.01 apart; stay off that sliver (it is the cut itself, not a blend a reader can see)
      if ([10, 25, 75, 90].some((cut) => pct > cut - 0.011 && pct < cut)) continue;
      expect(rampColour(stops, pct / 100).toLowerCase(), `p${pct}`).toBe(p.band[bandAt(pct)].toLowerCase());
    }
    expect(rampColour(stops, 0)).toBe(rampColour(stops, -0.2));   // off the ends: the end colour, never undefined
    expect(rampColour(stops, 1)).toBe(rampColour(stops, 1.4));
  });
  it("the arrow ink holds at least 3:1 on the ramp at every percentile (WCAG 1.4.11), sampled each 0.5 percent", () => {
    for (let i = 0; i <= 200; i++) {
      const fill = rampColour(stops, i / 200);
      expect(contrast(inkOn(fill, p), fill), `p${i / 2} ${fill}`).toBeGreaterThanOrEqual(3);
    }
  });
  it("and on the PALE wash of it over the card, in the palette's ink, at every percentile", () => {
    for (let i = 0; i <= 200; i++) {
      const wash = laid(rampColour(stops, i / 200), p.card, FORECAST_PALE_ALPHA);
      expect(contrast(p.ink, wash), `p${i / 2} ${wash}`).toBeGreaterThanOrEqual(3);
    }
  });
  it("the key's five swatches are the band's one colour, five different ones", () => {
    expect(new Set(Object.values(p.band)).size).toBe(5);
  });
});

describe("(T1395) the spacing scale", () => {
  it("is multiples of 4 up to 48, and a map overlay's edge is the page gutter", () => {
    expect(Object.values(SPACE)).toEqual([4, 8, 12, 16, 24, 32, 48]);
    expect(MAP_EDGE).toBe(GUTTER);
  });
});
