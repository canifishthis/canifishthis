/** (AGENTS 34d) the phone's switch: the test-bed link `canifishthis://testbed/proposal?p=fold:a`, at run time. See `proposal.d.ts` (branch proposal/0121-r4 only). */
import { useSyncExternalStore } from "react";
import { Linking } from "react-native";

let picks: Record<string, string> = {};
const subs = new Set<() => void>();
const take = (url: string | null | undefined) => {
  const m = /^canifishthis:\/\/testbed\/proposal\?p=(.*)$/.exec(url ?? "");
  if (!m) return;
  const out: Record<string, string> = {};
  for (const part of decodeURIComponent(m[1]!).split(",")) {
    const [t, o] = part.split(":");
    if (t && o && o !== "today") out[t.toLowerCase()] = o.toLowerCase();
  }
  picks = out;
  console.log(`[proposal] ${JSON.stringify(picks)}`);
  for (const f of [...subs]) f();
};
void Linking.getInitialURL().then(take);
Linking.addEventListener("url", ({ url }) => take(url));
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function useProposal(ticket: string): string | null {
  return useSyncExternalStore(subscribe, () => picks[ticket.toLowerCase()] ?? null);
}
