/** (T1910, WEB) a depth chart to read: the browser's own PDF tab. `openDepthChart.native.ts` is the phone's. */
import { openLinkShown } from "../openLink";

export const openDepthChart = (chart: { readonly url: string }): Promise<void> => openLinkShown(chart.url);
