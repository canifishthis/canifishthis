/**
 * (W46, T1825) A SMALL MAP'S FAILURE, SAID UNDER IT, and taken down when the map is whole again. A tile or a source the map asks for
 * again (`MapProps.onError`'s `asksAgain`) is a fault only until it comes (`onWhole`); any other failure stays for as long as the map.
 * Every one is reported (`mapError`), whether or not it mends.
 */
import { useCallback, useState } from "react";
import type { MapProps } from "@app/map";
import { mapError } from "@app/ui";

export function useMapFault(): { failed: boolean; onError: NonNullable<MapProps["onError"]>; onWhole: () => void } {
  const [lasting, setLasting] = useState(false);
  const [passing, setPassing] = useState(false);
  const onError = useCallback((e: Error, asksAgain?: boolean) => { mapError(e); (asksAgain ? setPassing : setLasting)(true); }, []);
  const onWhole = useCallback(() => setPassing(false), []);
  return { failed: lasting || passing, onError, onWhole };
}
