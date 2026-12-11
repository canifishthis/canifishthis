/** (0.12.1 proposals, lane P4) See `./proposalLook.d.ts`: `canifishthis://testbed/look?name=t1502&v=A`, test bed only. */
import { readProposalLook, type ProposalKey, type ProposalLook } from "@app/core";
import { useEffect, useState } from "react";
import { Linking } from "react-native";
import { onTestbed } from "./testbedFlag";

const looks = new Map<string, ProposalLook>();
const subs = new Set<() => void>();
let listening = false;

export function useProposalLook(key: ProposalKey): ProposalLook {
  const [, bump] = useState(0);
  useEffect(() => {
    if (!onTestbed()) return;
    if (!listening) {
      listening = true;
      Linking.addEventListener("url", ({ url }) => {
        const m = /^canifishthis:\/\/testbed\/look\?(.*)$/.exec(url);
        if (!m) return;
        const q = new URLSearchParams(m[1]);
        const n = q.get("name");
        if (!n) return;
        looks.set(n, readProposalLook(q.get("v")));
        console.log(`[look] ${JSON.stringify({ name: n, v: looks.get(n) })}`);
        for (const s of subs) s();
      });
    }
    const s = () => bump((x) => x + 1);
    subs.add(s);
    return () => { subs.delete(s); };
  }, []);
  return looks.get(key) ?? "today";
}
