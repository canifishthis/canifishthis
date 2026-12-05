/** (T1423, owner 2026-12-05) The web app has no Parking menu: "Directions" is today's link, `directionsUrl`, unchanged. */
import { directionsUrl } from "@app/core";
import { openLink } from "./openLink";

export function openDirections(q: { lat: number; lon: number }, os = "other"): Promise<void> {
  return openLink(directionsUrl(os, q.lat, q.lon));
}
