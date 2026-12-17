/**
 * (T1549) THE PHONE'S NOTICES FOR A SATELLITE DOWNLOAD, whole (rule 33: a test pins each finished string). On Android a
 * foreground service keeps the download going after the reader leaves or closes the app, and shows it in the notification
 * shade: a bar while it runs, then one notice when it ends. PROPOSALS (AGENTS 34d): the owner has not picked these words.
 * Plain words for a reader with English as a second language (owner 2026-11-30): short sentences, no idioms.
 *
 * Reached through `@app/core/corridor-notice-words`, never the package index, and only from a phone's files (AGENTS 34a).
 */

/** whole megabytes for a notice ("18"), never "0": a small area still says "1" */
const mb = (bytes: number): number => Math.max(1, Math.round(bytes / 1_000_000));

export const CORRIDOR_NOTICE_WORDS = {
  /** the name of the notification group in the phone's settings */
  channel: "Satellite map downloads",
  /** the bar's title: one area by name, or how many */
  title: (names: readonly string[]): string =>
    names.length === 1 ? `Downloading ${names[0]}` : `Downloading ${names.length} satellite areas`,
  /** the line under the title: "42% · 18 of 43 MB" (the size is left out while the estimate is not known) */
  progress: (percent: number, doneBytes: number, totalBytes: number | null): string =>
    totalBytes === null || totalBytes <= 0 ? `${percent}%`
      : `${percent}% · ${Math.min(mb(doneBytes), mb(totalBytes))} of ${mb(totalBytes)} MB`,
  /** the first moment, before the first progress */
  starting: "Starting the download",
  /** the end: saved */
  doneTitle: (names: readonly string[]): string =>
    names.length === 1 ? `${names[0]} is saved` : `${names.length} satellite areas are saved`,
  doneText: "You can use the satellite map with no connection.",
  /** the end: it did not finish */
  failTitle: "The download did not finish",
  failText: "Open the app to try again.",
  /** Android stops a long download after about 6 hours */
  timeoutTitle: "The download stopped",
  timeoutText: "Open the app and it will go on.",
} as const;

/**
 * (T1549, owner 2026-12-16 "Yes, in 1.0.1") THE NOTICE WHILE A DOWNLOAD WAITS FOR WI-FI ("Download large updates on Wi-Fi only"
 * is on and the phone is on mobile data). The shade shows it after the bar goes; it stays until the download goes on or ends.
 * The download does NOT go on by itself with the app closed (the Maps SDK runs only inside the app), so every look says the
 * reader opens the app on Wi-Fi, or leaves it out. Four WHOLE looks for the owner (AGENTS 34d); A is built meanwhile.
 * `EXPO_PUBLIC_WAIT_NOTICE_LOOK=A|B|C|D` picks one in a build for the proof pictures; only the picked look ships, the switch goes.
 */
const subject = (names: readonly string[]): string => names.length === 1 ? names[0]! : `${names.length} satellite areas`;
export const WAIT_NOTICE_LOOKS = {
  /** A: the owner's own words as the title, one plain line */
  A: (_: readonly string[]) => ({ title: "Waiting for Wi-Fi", text: "Open the app on Wi-Fi and the download goes on." }),
  /** B: the same, the title also says which area */
  B: (n: readonly string[]) => ({ title: `${subject(n)}: waiting for Wi-Fi`, text: "Open the app on Wi-Fi and the download goes on." }),
  /** C: says paused, and what to do */
  C: (_: readonly string[]) => ({ title: "Download paused", text: "Connect to Wi-Fi and open the app to go on." }),
  /** D: says what is not saved yet */
  D: (n: readonly string[]) => ({
    title: "Waiting for Wi-Fi",
    text: `${n.length === 1 ? `${n[0]} is` : `${n.length} satellite areas are`} not saved yet. Open the app on Wi-Fi to go on.`,
  }),
} as const;
export type WaitNoticeLook = keyof typeof WAIT_NOTICE_LOOKS;

/** the look this build shows: the switch's value if it names one, else A */
export function waitNotice(names: readonly string[], look: string | undefined = process.env.EXPO_PUBLIC_WAIT_NOTICE_LOOK): { title: string; text: string } {
  const k = look && look in WAIT_NOTICE_LOOKS ? (look as WaitNoticeLook) : "A";
  return WAIT_NOTICE_LOOKS[k](names);
}
