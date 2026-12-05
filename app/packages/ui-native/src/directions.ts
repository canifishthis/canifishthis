/**
 * (T1423, owner 2026-12-05: "Switch to C") THE ONE "DIRECTIONS" on the phone: the phone's own menu of map apps, none of ours.
 * iPhone: the system action sheet (`ActionSheetIOS`, built into React Native: no package fits better, the one
 * map-link library draws its own sheet on Android) listing the map apps that can open here (`canOpenURL`; the schemes
 * are in app.json `LSApplicationQueriesSchemes`). Android: a `geo:` link, which the system answers with its own "Open
 * with" list (plugins/with-map-queries.js declares the query). Phone only (owner 12-05: spots, and so Parking, are not on the web): the web's `spotParts.web.tsx` never imports this file.
 */
import { ActionSheetIOS, Linking, Platform } from "react-native";
import { androidGeoUrl, DIRECTIONS_WORDS, IOS_MAP_APPS, iosDirectionsUrl, iosMenu, iosProbe, type IosMapAppId } from "@app/core";
import { reportFailure } from "@app/ui";
import { openLink } from "./openLink";

type Point = { lat: number; lon: number };

async function iosApps(): Promise<readonly { id: IosMapAppId; name: string }[]> {
  const can = Object.fromEntries(await Promise.all(IOS_MAP_APPS.map(async (a) => [a.id, await Linking.canOpenURL(iosProbe(a))]))) as Record<IosMapAppId, boolean>;
  return iosMenu(can);
}

/** `os` defaults to the platform's (tests pass it). */
export async function openDirections(q: Point, os: string = Platform.select({ ios: "ios", default: "other" })): Promise<void> {
  if (os !== "ios") return openLink(androidGeoUrl(q.lat, q.lon));
  let apps: readonly { id: IosMapAppId; name: string }[];
  try { apps = await iosApps(); } catch (e) { reportFailure(e); return openLink(iosDirectionsUrl("apple", q.lat, q.lon)); }
  if (apps.length === 0) {
    // none answers: say so (reported, W46), and still try Apple Maps' web link, as before
    reportFailure(new Error("directions: no map app on this iPhone answered canOpenURL (maps, comgooglemaps, waze)"));
    return openLink(iosDirectionsUrl("apple", q.lat, q.lon));
  }
  if (apps.length === 1) return openLink(iosDirectionsUrl(apps[0]!.id, q.lat, q.lon));
  return new Promise<void>((done) => {
    ActionSheetIOS.showActionSheetWithOptions(
      { title: DIRECTIONS_WORDS.title, message: DIRECTIONS_WORDS.message,
        options: [...apps.map((a) => a.name), DIRECTIONS_WORDS.cancel], cancelButtonIndex: apps.length },
      (i) => { const a = apps[i]; if (a) void openLink(iosDirectionsUrl(a.id, q.lat, q.lon)).then(done); else done(); },
    );
  });
}
