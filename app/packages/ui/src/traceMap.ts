/**
 * (T1560, a PROPOSAL, temporary) THE DEV SWITCH for the options of what the Conditions card's connection map shows (AGENTS 34d).
 * The shipped value is `today` until the owner picks; read from the web page's `?traceMap=x|y` (a phone build has no query).
 *
 *   today  the release's one matched gauge (`section_gauge`): its route, its facts table and sentence
 *   x      the route to the HEADLINE's gauge (`headlineGauge`); the facts table and sentence only where that gauge is the matched one
 *   y      the route to the headline's gauge; no facts table
 */
export type TraceMapMode = "today" | "x" | "y";

export function traceMapMode(search: string | undefined = (globalThis as { location?: { search?: string } }).location?.search): TraceMapMode {
  const v = new URLSearchParams(search ?? "").get("traceMap");
  return v === "x" || v === "y" ? v : "today";
}
