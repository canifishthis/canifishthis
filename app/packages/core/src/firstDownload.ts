/**
 * (T1603, owner 2026-12-22) THE FIRST DOWNLOAD'S PAGE, its words: asked once on a phone with no release, before the first download
 * and before anything that counts the install or reports an error is sent. Apple 4.2.3(ii): say the size and ask first, on Wi-Fi
 * too. Apple 5.1.1(ii): say what is sent before it is. The crash switch's label and On / Off are `CRASH_WORDS`; the two buttons and
 * the privacy link are the app's own (`MOBILE_DATA_WORDS`, `MENU_WORDS.about.privacy`). Words live here (rule 33).
 */
export const FIRST_DOWNLOAD_WORDS = {
  title: "Download the map and rules?",
  /** `metered`: the phone is on mobile data, said first */
  body: (bytes: number, metered: boolean) => `${metered ? "You are on mobile data. " : ""}About ${Math.round(bytes / 1e6)} MB, one time. `
    + "Then the map and rules work with no cell service.",
  sends: "What the app sends us",
  count: {
    title: "A random number",
    body: "It counts how many people use the map. Mapbox, who makes the map, also counts with its own random number. "
      + "They do not have your name or your location.",
  },
  crash: "When the app has an error, we get a short report so we can fix it. It never has your location, spots or photos.",
} as const;

/** What the page's file holds: "pending" (a new install that has not answered yet) or "yes" (answered, or an install from before the page). */
export type FirstStartState = "pending" | "yes";

/**
 * The state a start begins with, from the kept word and whether this phone had an install id before this start. The answer is KEPT at
 * once, or the id this start makes would make the next start of an unanswered install look old.
 */
export function firstStartState(kept: string | null | undefined, hadInstallId: boolean): FirstStartState {
  const t = (kept ?? "").trim();
  if (t === "yes") return "yes";
  if (t === "pending") return "pending";
  return hadInstallId ? "yes" : "pending";
}
