/**
 * (T1411 step 2) THE WATER MAP TAB'S CORRIDOR PLACE: where "Save satellite for offline" goes (its window, the second part of
 * step 2). `.native.tsx` is a phone's: today it draws nothing, and on the test bed's build only it answers the seed's
 * links (`./bench.ts`). `.web.tsx` is nothing (owner 2026-12-05: no corridors on the web).
 */
import type { ReactNode } from "react";
import type { BenchWater } from "./bench";

export declare function CorridorSave(props: { water: BenchWater | null }): ReactNode;
