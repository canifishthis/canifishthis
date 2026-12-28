/**
 * (T1910) THE DEPTH CHARTS' INDEX, read once for the Facts tab (`useKeptFeed`), with where its files are.
 */
import type { DepthChartIndex } from "@app/core";
import type { DepthChartSource } from "@app/data";
import { useMemo } from "react";
import { useKeptFeed } from "./keptFeed";

export interface DepthChartsVM {
  readonly index: DepthChartIndex | null;
  readonly loading: boolean;
  /** the address of a file beside the index (core `depthChartFile`); null: this build has no charts */
  readonly url: ((file: string) => string) | null;
}

export function useDepthCharts(i: { source: DepthChartSource | null; wanted: boolean; epoch?: number }): DepthChartsVM {
  const { feed, loading } = useKeptFeed({ ...i, key: "depth charts" });
  return useMemo(() => ({ index: feed, loading, url: i.source?.url ?? null }), [feed, loading, i.source]);
}
