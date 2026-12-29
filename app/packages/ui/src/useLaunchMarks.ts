/**
 * (T1119) THE BROWSE MAP'S LAUNCHES, MARINAS AND PIERS: the release's own points (`launchMarks`), read the first time the map is near enough to
 * draw them (`near`) and kept from then on: the web does not fetch the file for a map that stays far out. Null: not read yet, or the release has
 * none. A file that is there and cannot be read is a fault, reported by `useAsync`.
 */
import { launchMarks, type AccessPoint } from "@app/core";
import type { WaterSource } from "@app/data";
import { useRef } from "react";
import { useAsync } from "./async";
import { sourceKey } from "./conditionsColour";

export function useLaunchMarks(source: WaterSource, near: boolean): readonly AccessPoint[] | null {
  const asked = useRef(false);
  asked.current ||= near;
  const got = useAsync(async () => launchMarks((await source.waterFacts())?.accessPoints() ?? null),
                       `launchmarks:${sourceKey(source)}`, asked.current);
  return got.state === "ready" ? got.value : null;
}
