import { useEffect, type RefObject } from "react";

/** (T1687) The browser's `inert` on what `ref` draws while `on`: no focus, no press, not read out (react-native-web hands no `inert` on). */
export function useInert(ref: RefObject<unknown>, on: boolean): void {
  useEffect(() => {
    const el = ref.current;
    if (!(el instanceof HTMLElement)) return;
    el.toggleAttribute("inert", on);
    return () => el.removeAttribute("inert");
  });
}
