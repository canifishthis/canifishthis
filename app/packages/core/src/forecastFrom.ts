/**
 * (T2169, owner 2027-01-01 "C: compare the days") "FORECAST FROM": which river forecast the Conditions tab reads, as one line that opens a list.
 * Each forecast has a row: its name and its colours for the next seven days at the place shown, so a reader sees where they differ before
 * picking. The words, the order and what a row says aloud are here; the days are the caller's.
 */
import { dayChip, FORECAST_ROW_DAYS, FORECAST_ROW_WORDS } from "./basinDays";
import { OWN_MODEL } from "./change";
import { standing, type Standing } from "./flow";
import { bandShort, FORECAST_PALE_WORD, type BAND_SHORT_ORDER } from "./standing";

export const FORECAST_FROM_WORDS = {
  from: "Forecast from",
  /** (owner 2027-01-01) the publisher's mix of CLEVER, COFFEE and ELF, what the app reads until another is picked */
  blend: "B.C. blend",
  beta: "BETA",
  /** the closed line's own word for a new forecast */
  isBeta: (name: string) => `${name} beta`,
  /** under an answer read from the app's own forecast */
  ownNote: `${OWN_MODEL} is this app's own forecast. It is new, so check the river before you go.`,
} as const;

/**
 * (T2187) THE FORECASTS OF ONE GAUGE: of those the feed offers, the ones that run here. One control for the app, so the pick on the map holds here too;
 * where the picked one does not run, `first` stands in and `missing` names it. null: a single forecast, and nothing to pick. `first`: the run a gauge draws
 * with no pick. A gauge draws one forecast's own numbers, never the blend, so its first row is that forecast, under its own name, and stands for "no pick".
 */
export interface ForecastsHere { readonly models: readonly string[]; readonly use: string | null; readonly first: string }
export function forecastsHere(offered: readonly string[], runs: readonly { readonly model: string }[], picked: string | null, first: string | null): { readonly here: ForecastsHere | null; readonly missing: string | null } {
  const names = new Set(runs.map((r) => r.model)), models = offered.filter((m) => names.has(m) && m !== first);
  const missing = picked !== null && names.size > 0 && !names.has(picked) ? picked : null;
  return { here: models.length && first !== null ? { models, use: picked !== null && models.includes(picked) ? picked : null, first } : null, missing };
}

/** One day of one forecast: its percentile (null: none) and whether the app is sure of it. */
export interface ForecastFromDay { readonly percentile: number | null; readonly unsure: boolean; /** (T2187) its word, where the caller has placed it already (one gauge's page) */ readonly band?: Standing | null }
type Band = (typeof BAND_SHORT_ORDER)[number];
export interface ForecastFromRow {
  /** the model; null: the blend */
  readonly model: string | null;
  readonly name: string;
  readonly beta: boolean;
  readonly on: boolean;
  /** seven, the first is tomorrow; `band` null: no forecast for the day */
  readonly days: readonly { readonly band: Band | null; readonly unsure: boolean }[];
  /** the whole row aloud */
  readonly label: string;
}
export interface ForecastFromVM {
  /** the days' names over the columns, two letters each */
  readonly heads: readonly string[];
  readonly rows: readonly ForecastFromRow[];
}

/** The closed line's name of the forecast in use (null: the blend). */
export const forecastFromName = (model: string | null): string =>
  model === null ? FORECAST_FROM_WORDS.blend : model === OWN_MODEL ? FORECAST_FROM_WORDS.isBeta(model) : model;

/** The list: the blend first, then the models as the feed orders them. `days` are of tomorrow on. `first` (T2187): at one gauge, the forecast that stands in the blend's place. */
export function forecastFromVM(models: readonly string[], use: string | null, today: Date,
                               daysOf: (model: string | null) => readonly ForecastFromDay[], first: string | null = null): ForecastFromVM {
  const chips = Array.from({ length: FORECAST_ROW_DAYS }, (_, i) => dayChip(today, i + 1));
  return {
    heads: chips.map((c) => c.slice(0, 2)),
    rows: [null, ...models].map((model) => {
      const got = daysOf(model);
      const days = chips.map((_, i) => {
        const p = got[i]?.percentile ?? null;
        if (got[i]?.band !== undefined) return { band: got[i]!.band as Band | null, unsure: false };
        return { band: p === null ? null : standing(p) as Band, unsure: p !== null && got[i]!.unsure };
      });
      const said = days.map((d, i) => `${chips[i]!} ${d.band === null ? FORECAST_ROW_WORDS.noForecast
        : [bandShort(d.band)!.toLowerCase(), d.unsure ? FORECAST_PALE_WORD : null].filter(Boolean).join(", ")}`);
      const name = model ?? first ?? FORECAST_FROM_WORDS.blend;
      return { model, name, beta: model === OWN_MODEL, on: model === use, days, label: `${forecastFromName(model ?? first)}: ${said.join("; ")}` };
    }),
  };
}
