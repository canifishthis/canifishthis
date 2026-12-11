/**
 * (T1509 PROPOSAL, 0.12.1 lane P3; owner: "the forecast chart: each model's line drawn differently, named on the chart, its key
 * matching") THE CHANGE CHART'S MODEL MARKS, pure. The thin model lines get the Hydrograph's own look (colour token + dash, T895);
 * a name can sit at a line's end; the handover on the bold line can say who is behind it before and after. The view decides
 * nothing: positions come from here, nudged apart so two names never print over each other.
 */
export const CHANGE_CHART_WORDS = {
  /** the bold line before the tick: every model still running */
  before: (models: readonly string[]): string => models.join(" + "),
  /** the bold line after the tick: the models left */
  after: (models: readonly string[]): string => (models.length === 1 ? `${models[0]} alone` : models.join(" + ")),
};

export interface EndLabel { model: string; /** 0..1 along the plot */ x: number; /** px from the top */ y: number }

/** The last point of an SVG path "M0,1 L2,3": [x, y]. */
export function pathEnd(d: string): [number, number] | null {
  const m = /([-\d.]+),([-\d.]+)\s*$/.exec(d);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

/** Where each thin line's name sits: at its end, nudged down so labels keep `gap` px between them (top-to-bottom order). */
export function endLabels(series: readonly { model: string; path: string; bold: boolean }[], width: number, height: number, gap = 12): EndLabel[] {
  const out = series.filter((s) => !s.bold).flatMap((s) => {
    const e = pathEnd(s.path);
    return e ? [{ model: s.model, x: width > 0 ? e[0] / width : 1, y: e[1] }] : [];
  }).sort((a, b) => a.y - b.y);
  for (let i = 1; i < out.length; i++) if (out[i]!.y - out[i - 1]!.y < gap) out[i]!.y = out[i - 1]!.y + gap;
  return out.map((l) => ({ ...l, y: Math.min(l.y, height - 4) }));
}
