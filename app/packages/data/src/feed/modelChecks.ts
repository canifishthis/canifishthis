/**
 * (T2169) WHAT A FORECAST MODEL'S PART OF THE FEED MUST BE LIKE TO BE READ. These files are written long after the app that reads them ships,
 * and a reader that trips over one row takes the whole map with it, the control to switch back too. So each row, run and change is looked at
 * where it comes in: one that is not whole is left out, as if the model had none there, and reported once.
 */
import { reportOnce, type RunChange, type SourceChange } from "@app/core";
import type { BelowDam, RiseWarning } from "../types";
import type { IndexFile } from "./http";

type Station = IndexFile["stations"][string];
/** The forecast parts of an index row, as one model gives them. `ahead` and `change` count only with the dated list: without it nobody knows the day they are from. */
export type ModelRow = Pick<Station, "ahead" | "aheadDays" | "change" | "changeUnknown" | "floodLate" | "dam" | "warning">;

const map = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const date = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v));
const maybe = (v: unknown, is: (v: unknown) => boolean): boolean => v === undefined || v === null || is(v);
const list = (v: unknown, is: (v: unknown) => boolean): v is unknown[] => Array.isArray(v) && v.every(is);
const text = (v: unknown): v is string => typeof v === "string" && v !== "";
const DIRS: readonly unknown[] = ["rise", "fall", "both", "steady"];

const end = (v: unknown): boolean => map(v) && date(v.day) && num(v.ratio) && num(v.value) && maybe(v.percentile, num) && maybe(v.points, num) && maybe(v.back, date) && maybe(v.until, date);
const isRunChange = (v: unknown): boolean => map(v) && DIRS.includes(v.dir) && num(v.base) && end(v.peak) && end(v.trough)
  && list(v.days, (d) => Array.isArray(d) && date(d[0]) && num(d[1]) && num(d[2])) && v.days.length > 0;
const isSourceChange = (v: unknown): boolean => isRunChange(v) && map(v) && list(v.models, text) && v.models.length > 0
  && map(v.reach) && Object.values(v.reach).every(date);
const isRowChange = (v: unknown): boolean => map(v) && num(v.discharge) && num(v.ratio) && v.ratio > 0 && DIRS.includes(v.dir) && date(v.day)
  && list(v.models, text) && maybe(v.percentile, num) && maybe(v.back, date) && maybe(v.ends, date);
const isDays = (v: unknown): boolean => map(v) && date(v.from) && list(v.discharge, (x) => x === null || num(x)) && list(v.model, (x) => x === null || text(x)) && maybe(v.lowWater, (x) => list(x, num));
const isAhead = (v: unknown): boolean => map(v) && Object.entries(v).every(([n, d]) => /^[1-9]\d*$/.test(n) && map(d) && maybe(d.discharge, num) && (d.level === undefined || num(d.level)) && maybe(d.move, num) && maybe(d.model, text));

const isDam = (v: unknown): boolean => map(v) && (v.kind === "dam" || v.kind === "weir") && (v.warns === "well" || v.warns === "roughly" || v.warns === "no");
const isWarning = (v: unknown): boolean => map(v) && date(v.by);

function part<T>(v: unknown, is: (v: unknown) => boolean, what: string): T | undefined {
  if (v === undefined || v === null) return undefined;
  if (is(v)) return v as T;
  reportOnce(`model file: ${what}`, new Error(`gauge feed: ${what} is not whole and is left out`));
  return undefined;
}

/**
 * (T2183) What a row or a run says of a dam above its gauge. null: it is not to be read at all, for the numbers below a dam mean little without
 * the words: a mark that can't be read, or one that says no forecast holds there.
 */
export function damOf(v: { readonly dam?: unknown; readonly warning?: unknown }, model: string): { dam?: BelowDam; warning?: RiseWarning } | null {
  if (v.dam === undefined || v.dam === null) return {};
  const dam = part<BelowDam>(v.dam, isDam, `the dam above a gauge of ${model}`), warning = part<RiseWarning>(v.warning, isWarning, `the warning of ${model}`);
  return !dam || dam.warns === "no" ? null : { dam, ...(warning ? { warning } : {}) };
}

/** One station's row of `models.json`, with only its whole parts; undefined: no row. */
export function modelRow(v: unknown, model: string): ModelRow | undefined {
  const r = part<ModelRow>(v, map, `a row of ${model}`);
  if (!r) return undefined;
  const dam = damOf(r, model);
  // no forecast holds there: the words alone stay
  if (!dam) return isDam(r.dam) ? { dam: r.dam! } : undefined;
  const aheadDays = part<NonNullable<ModelRow["aheadDays"]>>(r.aheadDays, isDays, `the dated days of ${model}`);
  const ahead = aheadDays && part<NonNullable<ModelRow["ahead"]>>(r.ahead, isAhead, `the days ahead of ${model}`);
  const change = aheadDays && part<NonNullable<ModelRow["change"]>>(r.change, isRowChange, `the change of ${model}`);
  return { ...dam, ...(aheadDays ? { aheadDays } : {}), ...(ahead ? { ahead } : {}), ...(change ? { change } : {}),
           ...(r.changeUnknown === true ? { changeUnknown: true } : {}), ...(r.floodLate === true ? { floodLate: true } : {}) };
}
/** A station file's change by one model (`changeBy`). */
export const modelChange = (v: unknown, model: string): SourceChange | null => part<SourceChange>(v, isSourceChange, `a gauge's change by ${model}`) ?? null;
/** The change a run of the app's own tells. */
export const ownRunChange = (v: unknown, model: string): RunChange | null => part<RunChange>(v, isRunChange, `the run's change of ${model}`) ?? null;
/** The runs of the app's own in a station file: each a record, by its name. */
export const ownRuns = (v: unknown): [string, Record<string, unknown>][] =>
  Object.entries(part<Record<string, unknown>>(v, map, "the list of own runs") ?? {}).filter((e): e is [string, Record<string, unknown>] => part(e[1], map, `the run of ${e[0]}`) !== undefined);
