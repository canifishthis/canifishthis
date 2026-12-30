/** (T2144, owner 2026-12-29, ui-late-top "B: Name beside Back") true inside a water's frame whose back row says the water's name: nothing under it says it again. */
import { createContext, useContext } from "react";

export const NameInBarContext = createContext(false);
export const useNameInBar = (): boolean => useContext(NameInBarContext);
