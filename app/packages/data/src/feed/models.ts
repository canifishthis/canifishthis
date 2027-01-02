/**
 * (T2169, owner 2027-01-01 "we might want to put the new model as an option in 1.1") ONE FORECAST MODEL'S OWN DAYS, IN PLACE OF THE MIX.
 *
 * `index.json` carries for each gauge the forecast days of the publisher's mix (CLEVER, COFFEE, ELF, joined). Its `models` names the forecasts a
 * reader can pick instead, and `models.json` beside it holds each one's days in the index's own shape. Laid over the index ONCE, here, every
 * reader follows: the map, the days, a creek with no gauge, a saved spot. What is not a forecast (the reading, its rank, the temperature)
 * stays the index's, and so does a forecast of a LEVEL: the models here are of flow. Only
 * where a model gives a level itself (our own, at a gauge that measures nothing else) is that the level's day.
 *
 * A GAUGE THE MODEL DOES NOT FORECAST HAS NO FORECAST DAYS: never the mix's under the model's name. And where the model's file is not here the
 * index stays the mix's whole, with no `model` on it, so the control names the mix.
 */
import { bcToday, wallIso } from "@app/core";
import type { NearAhead } from "../panel";
import type { IndexFile, RawForecast, StationFile } from "./http";
import { damOf, modelChange, modelRow, ownRunChange, ownRuns, type ModelRow } from "./modelChecks";

type Station = IndexFile["stations"][string];
export interface ModelsFile {
  fetchedAt?: string;
  models: Record<string, { stations: Record<string, ModelRow>;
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

const offered = (idx: { readonly models?: unknown } | null): readonly string[] =>
  (Array.isArray(idx?.models) ? idx.models.filter((m): m is string => typeof m === "string" && m !== "") : []);

const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;
/** The row's own level days, keyed from the day the model's are (`from`); none where the two can't be set side by side. */
function levelDays(s: Station, from: string | undefined): NonNullable<Station["ahead"]> {
  const to = from === undefined ? 0 : s.aheadDays ? day(s.aheadDays.from) - day(from) : NaN, out: NonNullable<Station["ahead"]> = {};
  for (const [n, d] of Object.entries(s.ahead ?? {}))
    if (typeof d.level === "number" && Number(n) + to >= 1) out[String(Number(n) + to)] = { level: d.level, ...(d.levelModel ? { levelModel: d.levelModel } : {}) };
  return out;
}
/** A row's days: the model's flow, and the index's level where the model gives none of its own. */
function daysOf(s: Station, r: ModelRow | undefined): Pick<Station, "ahead" | "aheadDays"> {
  const own = r?.aheadDays, level = levelDays(s, own?.from);
  if (!own) return Object.keys(level).length ? { ahead: level, ...(s.aheadDays ? { aheadDays: { from: s.aheadDays.from, discharge: [], model: [] } } : {}) } : {};
  const ahead = Object.keys(level).length || r.ahead ? { ...level, ...r.ahead } : undefined;
  for (const n of Object.keys(level)) ahead![n] = { ...(r.ahead?.[n]?.level === undefined ? level[n] : {}), ...r.ahead?.[n] };
  return { aheadDays: own, ...(ahead ? { ahead } : {}) };
}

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
    const r = modelRow(own.stations[id], model), days = daysOf(s, r);
    // below a dam that no forecast holds for the row is its words alone, and the gauge has no forecast
    const none = r?.dam?.warns === "no";
    stations[id] = r && !none ? { ...now, forecast: true, ...days, ...(r.dam ? { dam: r.dam } : {}), ...(r.warning ? { warning: r.warning } : {}), ...(r.change ? { change: r.change } : {}),
                         ...(r.changeUnknown ? { changeUnknown: true } : {}), ...(r.floodLate ? { floodLate: true } : {}) }
      : { ...now, ...days, forecast: days.ahead !== undefined, ...(none ? { dam: r.dam } : {}) };
  }
  const near = nearAhead(own.near);
  const out: IndexFile = { ...idx, model, stations, ...(near ? { nearAhead: near } : {}) } as IndexFile;
  let by = made.get(idx);
  if (!by) made.set(idx, (by = new Map()));
  by.set(model, { file, out });
  return out;
}

/**
 * (T2169) The Province's runs, and the app's own while the index offers them by name. A run that is not of the forecast in use (under the
 * mix: one of the app's own) keeps its line and is `aside`: the Change block does not list it where the one in use has nothing to tell.
 */
function runsOf(f: StationFile | null, idx: IndexFile | null): Record<string, RawForecast> {
  const model = idx?.model, names = offered(idx), out: Record<string, RawForecast> = {};
  for (const [m, r] of Object.entries(f?.forecasts ?? {})) out[m] = model === undefined || m === model ? r : { ...r, aside: true };
  for (const [m, r] of ownRuns(f?.ownForecasts)) {
    const dam = names.includes(m) ? damOf(r, m) : null;
    if (!dam) continue;
    const { dam: _d, warning: _w, ...run } = r, past = dam.warning && dam.warning.by < wallIso(bcToday());
    out[m] = { ...run as unknown as RawForecast, model: m, own: true, ...(dam.dam ? { dam: dam.dam } : {}), ...(dam.warning && !past ? { warning: dam.warning } : {}), change: ownRunChange(r.change, m), ...(m === model ? {} : { aside: true as const }) };
  }
  return out;
}

/** What `httpFeed` reads the models with. `picked`: the one the reader picked; null: the mix. */
export interface ForecastModels {
  picked(): string | null;
  readonly offered: typeof offered; readonly withModel: typeof withModel; readonly runsOf: typeof runsOf; readonly change: typeof modelChange;
}
export const forecastModels = (picked: () => string | null): ForecastModels => ({ picked, offered, withModel, runsOf, change: modelChange });
