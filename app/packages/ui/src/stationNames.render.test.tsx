/** (T1316) Station names follow the release: a new source (a data update with the app open) is read again. */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import type { WaterSource } from "@app/data";
import { useStationNames } from "./stationNames";

afterEach(cleanup);
const src = (name: string) => ({ gaugePoints: async () => [{ station: "08MH001", name }] }) as unknown as Pick<WaterSource, "gaugePoints">;

describe("useStationNames", () => {
  it("reads the new release's gauges after the source is swapped", async () => {
    let s = src("Old name");
    const { result, rerender } = renderHook(() => useStationNames(s));
    await waitFor(() => expect(result.current.get("08MH001")).toBe("Old name"));
    s = src("New name");
    rerender();
    await waitFor(() => expect(result.current.get("08MH001")).toBe("New name"));
  });
});
