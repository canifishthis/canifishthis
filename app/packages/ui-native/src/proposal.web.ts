/** (AGENTS 34d) the web dev build's switch, read once at start. See `proposal.d.ts`. */
import { PixelRatio } from "react-native";

const QUERY = (() => { try { return new URLSearchParams(window.location.search); } catch { return new URLSearchParams(); } })();
const PICKS: Record<string, string> = (() => {
  const out: Record<string, string> = {};
  for (const part of (QUERY.get("p") ?? "").split(",")) {
    const [t, o] = part.split(":");
    if (t && o) out[t.toLowerCase()] = o.toLowerCase();
  }
  return out;
})();
export const proposal = (ticket: string): string | null => PICKS[ticket.toLowerCase()] ?? null;

/** `?fs=1.3`: the pictures' "largest text" (a browser has no OS text size): every Text is drawn that much larger and the
 *  parts that read `PixelRatio.getFontScale()` see it. Null: today's. */
export const devFontScale: number | null = (() => {
  const n = Number(QUERY.get("fs"));
  if (!(n > 1 && n <= 2)) return null;
  PixelRatio.getFontScale = () => n;
  return n;
})();
