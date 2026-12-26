/**
 * (T303) MY LOCATION ON THE PHONE MAP (`PhoneMap.tsx`): the camera to the fix, and the dot (`../me.ts`) for the binding.
 */
import { useEffect, useMemo, useRef } from "react";
import type { MapRenderer } from "../contract";
import type { MapProps } from "../map-props";
import { now } from "@app/core";
import { meCamera, meData, mePaint } from "../me";
import type { Live } from "./live";

export function useMe(live: Live, me: MapProps["me"], theme: MapProps["theme"], renderer: MapRenderer) {
  // (T303) My location: the camera goes to the fix each time the button asks and, while following, to each new fix (as
  // the web's `useMe`). The dot is ours (`me.ts`), not MapLibre's UserLocation, which drew nothing on Android.
  const own = useRef(0);
  const aim = useRef(meCamera());
  useEffect(() => {
    if (!me?.on || !me.fix) return;
    const last = me.centred ?? own;
    const pressed = me.centre !== last.current;
    last.current = me.centre;
    const to = aim.current(pressed, me.following, live.camNow.current.zoom, me.zoom, now(), live.asked.current.pending(now()));
    if (to) renderer.easeTo({ lon: me.fix.lon, lat: me.fix.lat, zoom: to.zoom }, { duration: to.duration });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.centre, me?.on, me?.following, me?.fix?.lat, me?.fix?.lon]);
  const meFix = me?.on ? me.fix : null;
  const meJson = useMemo(() => meData(meFix), [meFix?.lat, meFix?.lon]);  // eslint-disable-line react-hooks/exhaustive-deps
  const meLook = useMemo(() => mePaint(theme, meFix), [theme, meFix?.lat, meFix?.accuracy, meFix?.old]);  // eslint-disable-line react-hooks/exhaustive-deps
  /** the reader's own pan or pinch stops following (our eases are not user interaction); the dot stays */
  const meNow = useRef(me);
  meNow.current = me;
  // (test bed only) the camera link puts this map where a scenario asks, at once (`native/camProbe.ts`)
  return { meJson, meLook, meNow };
}
