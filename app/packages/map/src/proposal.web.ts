/** (AGENTS 34d) the web's switch: `?p=`, read once at start. See `proposal.d.ts` (branch proposal/0121-r4 only). */
const PICKS: Record<string, string> = (() => {
  const out: Record<string, string> = {};
  let q = "";
  try { q = new URLSearchParams(window.location.search).get("p") ?? ""; } catch { /* no window: today's */ }
  for (const part of q.split(",")) {
    const [t, o] = part.split(":");
    if (t && o) out[t.toLowerCase()] = o.toLowerCase();
  }
  return out;
})();
export const useProposal = (ticket: string): string | null => PICKS[ticket.toLowerCase()] ?? null;
