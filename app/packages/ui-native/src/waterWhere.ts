/**
 * (T1425 pick B, owner 2026-12-08: "B but we should dont the same name banner the region + near town is good") THE LINE
 * UNDER A SHARED-NAME WATER'S NAME, from the water's host (`@app/ui` `useSameNameLine`) to every view's name row
 * (`WaterTitle`): "Cariboo · near 100 Mile House". Null: a name no other water has (nothing drawn). Its own small file so the
 * shell's host can provide it without loading the frame.
 */
import { createContext } from "react";

export const WaterWhereContext = createContext<string | null>(null);
