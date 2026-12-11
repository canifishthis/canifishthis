/**
 * (T1511 PROPOSAL, 0.12.1 lane P3) THE GAUGE CHART'S THREE OPEN WORDS, each in the options the owner will pick from. Web dev
 * build only (`?p=t1511h:a|b|c`, `t1511l:a|b|c`, `t1511s:a|b|c`); the pick goes into `CONDITIONS_WORDS` and this file is deleted.
 */
export const CHART_LOOK_WORDS = {
  /** the hint, whole: touch and pointer, the long one (as `CONDITIONS_WORDS.zoomHint`) and a short one that fits the band */
  hintShort: { touch: "Pinch to zoom", pointer: "Scroll to zoom" },
  /** the span chip, "72 h" made true: the chart draws the past 72 hours AND the forecast days */
  span72: {
    a: { withForecast: "72 h + forecast", plain: "72 h", spoken: "Last 72 hours and the forecast", spokenPlain: "Last 72 hours" },
    b: { withForecast: "Recent", plain: "Recent", spoken: "The last days and the forecast", spokenPlain: "The last days" },
    c: { withForecast: "3 d + forecast", plain: "3 d", spoken: "Last 3 days and the forecast", spokenPlain: "Last 3 days" },
  },
  /** the two range entries in the key (the pick `c` says them plainly, with the years said) */
  ranges: {
    c: { middleHalf: "half of years", band: "9 in 10 years" },
  },
  /** the fills' strength (plot and key swatch alike): today's, then the stronger pair */
  fill: { today: { band: 0.06, middle: 0.11 }, strong: { band: 0.12, middle: 0.26 } },
};
