/** (T1910, WEB) a depth chart's pictures kept in the page while it is open, and a chart to read in the browser's own PDF tab. `chartFile.native.ts` is the phone's. */
import { loadOnceBy } from "@app/core";
import { fetchResilient } from "@app/data";
import { openLinkShown } from "../openLink";
import { isChartFile } from "./chartBytes";

/** the last few looked at: about 100 KB a chart */
const held = loadOnceBy<string, string>({ newest: 40 });

export const chartFile = (name: string, url: string): Promise<string> => held.get(name, async () => {
  const bytes = await fetchResilient(url, { attempts: 2 });
  if (!isChartFile(name, bytes)) throw new Error(`${url}: not a chart file`);
  return URL.createObjectURL(new Blob([bytes as BlobPart], { type: "image/webp" }));
});

export const chartPicture = (_name: string, url: string): string => url;
export const openDepthChart = (chart: { readonly url: string }): Promise<void> => openLinkShown(chart.url);
