/**
 * (T1923) A water's other names, from the water's host (`@app/ui` `useOtherNames`) to every view's name row (`WaterTitle`),
 * as `waterWhere.ts` brings the shared-name line. Empty: it has none, or they are not read yet (nothing drawn).
 */
import { createContext } from "react";
import type { OtherName } from "@app/core";

export const OtherNamesContext = createContext<readonly OtherName[]>([]);
