/**
 * (T1306) WHICH SURFACE IS DRAWN: "web" (the website) or "app" (a phone). The ONE place a component learns it, to read
 * `MORE_WHERE` (core/menu/where.ts) with `showsOn`; no row or control asks the platform on its own. A store-shots web
 * build draws the phone's screens (storeShots.ts), so it is "app".
 */
import { Platform } from "react-native";
import type { Surface } from "@app/core";
import { phoneScreensOnWeb } from "./storeShots";

export const surface = (): Surface => Platform.select<Surface>({ web: phoneScreensOnWeb() ? "app" : "web", default: "app" });
