/**
 * BACK ONLINE, A GAUGE'S READING IS ASKED FOR AGAIN. With no signal the phone's saved copy answers ("Reading saved on this device"), and the page
 * asked again only on its 5-minute beat. When the device comes back online and a saved copy has stood in, the gauges' readers ask at once, and a few
 * more times if that failed: a phone says "connected" before its line carries anything. The last try is for a request that hung: it gives up after
 * about a minute and a half.
 */
import { useEffect } from "react";
import type { GaugeFeed } from "@app/data";
import { feedMoved } from "./feedVersion";
import type { OnlineLike } from "./spots";

const TRIES_MS = [500, 3_000, 10_000, 30_000, 120_000] as const;

export function useGaugesBackOnline(net: OnlineLike, feed: Pick<GaugeFeed, "savedStood">): void {
  useEffect(() => {
    let timers: ReturnType<typeof setTimeout>[] = [];
    const drop = () => { timers.forEach(clearTimeout); timers = []; };
    const off = net.subscribe((on) => {
      drop();
      if (on) timers = TRIES_MS.map((ms) => setTimeout(() => { if (net.online() && feed.savedStood?.()) feedMoved("gauges"); }, ms));
    });
    return () => { off(); drop(); };
  }, [net, feed]);
}
