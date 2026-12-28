import type { RefObject } from "react";

/** (T1687) What `ref` draws takes no focus, no press and is not read out while `on` (the web: inert.web.ts; a phone needs nothing). */
export declare function useInert(ref: RefObject<unknown>, on: boolean): void;
