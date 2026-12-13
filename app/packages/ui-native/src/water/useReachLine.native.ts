/** (T1545) A phone's unnamed reach line, read as the save window reads it. See `./useReachLine.d.ts`. */
import { reportFailure } from "@app/core";
import type { TileEndpoints } from "@app/map";
import { corridorLines } from "@app/map/corridors";
import { useEffect, useState } from "react";
import { growingRead } from "../corridors/growingRead";
import type { ReachLine } from "./useReachLine";

/** the read stopped because the reach changed or the screen went: not a failure */
const GONE = new Error("reach line: no longer wanted");

type Box = readonly [number, number, number, number];

/** The box that holds these lines (null: none). */
function linesBox(lines: readonly (readonly (readonly [number, number])[])[]): [number, number, number, number] | null {
  let b: [number, number, number, number] | null = null;
  for (const l of lines) for (const [x, y] of l) b = b ? [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)] : [x, y, x, y];
  return b;
}

export function useReachLine(on: boolean, key: string, at: TileEndpoints, sections: readonly number[], box: Box | null): ReachLine | null {
  const [got, setGot] = useState<{ key: string; line: ReachLine | null } | null>(null);
  useEffect(() => {
    if (!on || !box || !sections.length) return;
    let live = true;
    // another reach, or the screen gone: no further read is started (the growing read goes on to its next box), and the one
    // in flight is dropped
    const read: typeof corridorLines = (a, ss, b) => live ? corridorLines(a, ss, b) : Promise.reject(GONE);
    growingRead(at, sections, [box[0], box[1], box[2], box[3]], read).then((lines) => {
      const frame = linesBox(lines);
      if (live) setGot({ key, line: frame ? { lines, frame } : null });
    }, (e) => { if (!live) return; reportFailure(e); setGot({ key, line: null }); });
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the reach, not the arrays' identity
  }, [on, key]);
  return on && got?.key === key ? got.line : null;
}
