/**
 * (T2169, owner 2027-01-01 "we might want to put the new model as an option in 1.1") ONE FORECAST MODEL'S OWN DAYS, IN PLACE OF THE MIX.
 *
 * `index.json` carries for each gauge the forecast days of the publisher's mix (CLEVER, COFFEE, ELF, joined). Its `models` names the forecasts a
 * reader can pick instead, and `models.json` beside it holds each one's days in the index's own shape. Laid over the index ONCE, here, every
 * reader follows: the map, the days, a creek with no gauge, a saved spot. What is not a forecast (the reading, its rank, the temperature)
 * stays the index's.
 *
 * A GAUGE THE MODEL DOES NOT FORECAST HAS NO FORECAST DAYS: never the mix's under the model's name. And where the model's file is not here the
 * index stays the mix's whole, with no `model` on it, so the control names the mix.
 */
import type { NearAhead } from "../panel";
import type { IndexFile } from "./http";

/** beside `index.json`; asked for only once a model is picked or the list of them is opened */
export const MODELS_FILE = "models.json";

type Station = IndexFile["stations"][string];
/** The forecast parts of an index row, as one model gives them. `ahead` is kept only with its dated list: without it nobody knows its first day. */
type ModelRow = Pick<Station, "ahead" | "aheadDays" | "change" | "changeUnknown" | "floodLate">;
export interface ModelsFile {
  fetchedAt?: string;
  /** `own`: the app's own forecast, so the Province's credit (the index's `forecastAttribution`) is not said of it. Every other model keeps the credit. */
  models: Record<string, { stations: Record<string, ModelRow>; own?: true;
                         /** how many days ahead the release's gauges nearby may speak for a stream with no gauge, where this forecast was tested so */
                         near?: NearAhead }>;
}

/** `near` as the panels read it: none where it is not whole, so a file that is half right says nothing it was not tested for */
function nearAhead(v: unknown): NearAhead | null {
  const n = v as NearAhead | null | undefined;
  return n && Number.isInteger(n.days) && n.days > 0 && Array.isArray(n.plusMinus) && n.plusMinus.length >= n.days
    && n.plusMinus.every((x) => Number.isFinite(x) && x >= 0) ? { days: n.days, plusMinus: n.plusMinus } : null;
}

/** What a reader can pick from (`GaugeFeed.choices`). */
export interface ForecastChoices {
  /** the models whose days are here, in the feed's order */
  readonly models: readonly string[];
  /** the index as it reads under one of them; null: under the mix */
  by(model: string | null): IndexFile | null;
}

export const offered = (idx: { readonly models?: unknown } | null): readonly string[] =>
  (Array.isArray(idx?.models) ? idx.models.filter((m): m is string => typeof m === "string" && m !== "") : []);

/** one overlay per index, file and model: the same object while neither file moves (`ageIndex` keeps its work by it) */
const made = new WeakMap<IndexFile, Map<string, { file: ModelsFile; out: IndexFile }>>();

export function withModel(idx: IndexFile, file: ModelsFile | null, model: string): IndexFile {
  const own = file && Object.hasOwn(file.models, model) ? file.models[model] : undefined;
  if (!file || !own) return idx;
  const kept = made.get(idx)?.get(model);
  if (kept?.file === file) return kept.out;
  const stations: IndexFile["stations"] = {};
  for (const [id, s] of Object.entries(idx.stations)) {
    const { ahead: _a, aheadDays: _d, change: _c, changeUnknown: _u, floodLate: _f, forecast: _h, ...now } = s;
    const r = own.stations[id];
    stations[id] = r ? { ...now, forecast: true, ...(r.aheadDays ? { aheadDays: r.aheadDays, ...(r.ahead ? { ahead: r.ahead } : {}) } : {}), ...(r.change ? { change: r.change } : {}),
                         ...(r.changeUnknown ? { changeUnknown: true } : {}), ...(r.floodLate ? { floodLate: true } : {}) }
      : { ...now, forecast: false };
  }
  const { forecastAttribution: credit, ...rest } = idx as IndexFile & { forecastAttribution?: string };
  const near = nearAhead(own.near);
  const out: IndexFile = { ...rest, model, stations, ...(near ? { nearAhead: near } : {}), ...(!own.own && credit !== undefined ? { forecastAttribution: credit } : {}) } as IndexFile;
  let by = made.get(idx);
  if (!by) made.set(idx, (by = new Map()));
  by.set(model, { file, out });
  return out;
}
