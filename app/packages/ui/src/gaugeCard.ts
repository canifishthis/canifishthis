/**
 * (T1560, a PROPOSAL for the owner: "should we remove the gauge cards and only have the river's Conditions card?") THE DEV
 * SWITCH for the options of how a tapped gauge opens. It exists only to take pictures of each option built in the app
 * (AGENTS 34d); the shipped value is `today`. Read from the web page's `?gaugeCard=a|b`; a phone build never has a query,
 * so it is always `today`.
 *
 *   today  the gauge's own page: reading, chart, the waters it serves
 *   a      a gauge on a water opens that water's Conditions card with this gauge chosen; a gauge on no water keeps its page
 *   b      the gauge's page is a short header (name, reading) whose water rows open that water's card on this gauge
 */
export type GaugeCardMode = "today" | "a" | "b";

export function gaugeCardMode(search: string | undefined = (globalThis as { location?: { search?: string } }).location?.search): GaugeCardMode {
  const v = new URLSearchParams(search ?? "").get("gaugeCard");
  return v === "a" || v === "b" ? v : "today";
}
