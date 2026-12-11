/** (0.12.1 proposals, P1) the browser's: `?p1494=a` etc., read once from the page's query. See `proposal.d.ts`. */
import { setP1SourcesLook } from "@app/core";
import type { P1Look, P1Ticket } from "./proposal";

const LOOKS: readonly P1Look[] = ["a", "b", "c", "d"];
let read: URLSearchParams | null = null;

export function p1Look(t: P1Ticket): P1Look | null {
  if (!read) {
    // read lazily, never at load: the site's prerender imports this file with no page to read (`globalThis.location` absent)
    read = new URLSearchParams(globalThis.location?.search ?? "");
    const sources = read.get("p1496")?.toLowerCase();
    // T1496: the salmon Sources sheet is composed in core; its look is handed there at the first read. The owner picked
    // round 2's B (every source folded, 12-11): it is the web's default here; `?p1496=off` draws the sheet as it ships
    setP1SourcesLook(sources === "off" ? null : sources === "a" || sources === "c" ? sources : "b");
  }
  const v = read.get(`p${t}`)?.toLowerCase() ?? null;
  return v && (LOOKS as readonly string[]).includes(v) ? (v as P1Look) : null;
}

