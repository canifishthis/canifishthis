/**
 * (T1561, a PROPOSAL, temporary; owner 2026-12-13: "tension between level and flow ... hard to know which one you're currently on")
 * THE DEV SWITCH for the options of how the card makes clear whether it shows Flow or Level (AGENTS 34d). Shipped: `today`.
 * Read from the web page's `?flowLevel=a|b|c` (a phone build has no query).
 *
 *   today  a Flow | Level | Change strip over the headline AND a Flow | Level toggle on the chart, tied to each other
 *   a      ONE control: the chart's own Flow | Level is gone; the strip over the headline drives headline, map and chart
 *   b      as A, and each part says its quantity in its title ("ESTIMATE FOR THIS SPOT · FLOW")
 *   c      Level belongs to the chart: the strip over the headline is Flow | Change (the headline is ranked in Flow, T971); the chart
 *          keeps Flow | Level on its own, and the chart's Level does not touch the headline
 */
export type FlowLevelMode = "today" | "a" | "b" | "c";

export function flowLevelMode(search: string | undefined = (globalThis as { location?: { search?: string } }).location?.search): FlowLevelMode {
  const v = new URLSearchParams(search ?? "").get("flowLevel");
  return v === "a" || v === "b" || v === "c" ? v : "today";
}
