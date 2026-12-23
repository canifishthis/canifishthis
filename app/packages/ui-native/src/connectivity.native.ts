/**
 * THE DEVICE'S WORD ON BEING ONLINE, on a phone: `@react-native-community/netinfo` (owner 2026-10-21 late: "Add
 * network-status detection on phones (netinfo)"), so satellite leaves the moment the phone goes offline and comes back
 * the moment it returns. How its state is read, and the fallback when its native module is not linked, are
 * `netInfoConnectivity.ts`'s; the one-tile probe stays (`useImageryReach`) for what NetInfo cannot see.
 *
 * Loaded lazily: NetInfo throws on import where its native module is missing (a development client built before it
 * was added), and that must cost satellite's instant switch, not the app.
 *
 * (T1765) On an iPhone, whether the connection costs data is asked of iOS too (modules/bg-download, which already follows
 * the network path): NetInfo calls another phone's hotspot plain Wi-Fi there. Android's module has no such word (NetInfo
 * says it itself), nor has a development client built before it: NetInfo alone is then read, as before.
 */
import { requireOptionalNativeModule } from "expo";
import type { Connectivity } from "@app/ui";
import { netInfoConnectivity, type NetInfoLike, type NetworkCost } from "./netInfoConnectivity";

declare const require: (id: string) => { default: NetInfoLike };

const native = requireOptionalNativeModule<{
  costsData?(): boolean;
  addListener(event: "networkCost", on: (e: { costsData: boolean }) => void): { remove(): void };
}>("BgDownload");

const cost: NetworkCost | null = native?.costsData ? {
  costsData: () => native.costsData!(),
  watch: (on) => { const sub = native.addListener("networkCost", (e) => on(e.costsData)); return () => sub.remove(); },
} : null;

export const connectivity: Connectivity = netInfoConnectivity(() => require("@react-native-community/netinfo").default, cost);
