/**
 * THE PHONE'S `<Map/>` (T1433): the platform switch is this FILE (AGENTS 34a), typed with its web twin by `./Map.d.ts`;
 * the bundler picks `Map.native.tsx` or `Map.web.tsx`. The phone map itself, Mapbox through `@rnmapbox/maps`, is `native/`.
 * (T1324 scratch) the test bed's link `canifishthis://testbed/look?v=<id>` names a tile-size look variant
 * (`look-variant.ts`); the archives are in `LOOK_DIR` on the device.
 */
import { createElement, useEffect } from "react";
import { Linking } from "react-native";
import { Map as PhoneMap } from "./native/PhoneMap";
import { lookVariantFor, setLookVariant, useLooked } from "./look-variant";
import type { MapProps } from "./map-props";

const LOOK_DIR = "/storage/emulated/0/Android/data/ca.canifishthis.app/files/look/";

export const Map = (p: MapProps) => {
  useEffect(() => {
    if (!(globalThis as { __panProbe?: boolean }).__panProbe) return;
    const on = (url: string) => {
      const m = /^canifishthis:\/\/testbed\/look\?v=(\w+)$/.exec(url);
      if (m) setLookVariant(m[1] === "none" ? null : lookVariantFor(m[1]!, LOOK_DIR));
    };
    Linking.getInitialURL().then((u) => { if (u) on(u); }).catch(() => {});
    const sub = Linking.addEventListener("url", ({ url }) => on(url));
    return () => sub.remove();
  }, []);
  return createElement(PhoneMap, { ...p, at: useLooked(p.at) });
};
