/**
 * (T234) THE PHONE'S NOTIFICATIONS — made on the phone (owner 2026-11-05: no account; T739 2026-11-14: a push token, below).
 *
 *   the check   `expo-background-task` (Android WorkManager, iOS BGTaskScheduler) runs `runBackgroundCheck` (@app/data)
 *               every ~15 min at best — the system decides; Doze stretches it while the phone is idle. Defined HERE, at
 *               module scope, because a headless start (the app closed) evaluates the bundle and runs the task without
 *               mounting anything: App.tsx imports this file. It reads the same feed file (`fetchObs`, the feed base the
 *               app reads) and the same release manifest the update service checks; it never downloads a release (the
 *               app takes the update when it is opened, under the mobile-data setting, T231/T298).
 *   raising     `expo-notifications`, local only (`scheduleNotificationAsync`, trigger now, on its channel). The two Android
 *               channels are made before the first one is raised.
 *   permission  Android 13+ POST_NOTIFICATIONS: read without a dialog, asked only through `ask` (the reader turned
 *               something on, `@app/ui` `useNotifications`).
 *   taps        a tap hands its data to the app (`onTap`): a gauge alert opens that water's Conditions; (T200) a stocked lake
 *               alert that lake's Facts (several lakes: just the app); "new data ready"
 *               just opens the app, which applies the update as it always does; (v1.1) "a new version of the app" opens
 *               the bell on its App update (what's new + Update, T390).
 *   versions    (v1.1) the new-version notice reads the version file OUR server publishes for this build's channel
 *               (core `appVersionFileUrl`: `latest.json` beside the staging APK page; a store build has none).
 *               Never Play's own check: Play's in-app update API needs the app in the foreground.
 *   push        (T739, owner 2026-11-14) while the reader has notifications on, this phone's push token (`./pushToken`:
 *               APNs on iPhone; none on Android, owner 2026-11-16: no Android push, no task) is registered with our
 *               worker (`PUSH_URL`, POST /push/register; withdrawn when they turn off). The worker's content-free
 *               "check now" push starts PUSH_TASK: `runWake` (@app/data) — the update service's check in this runtime
 *               (it starts a newer release's download when the mobile-data setting allows) and then the SAME check as
 *               the periodic task, which stays. The worker learns the token and the platform, nothing else.
 *               (T1116) Only while the phone's permission is granted as well (`@app/ui` `pushWanted`): the permission
 *               is read again on every return to the front (`onResume`), so one turned off in the phone's settings
 *               withdraws the token then, and one turned back on sends it again.
 */
import { AppState, Linking, Platform } from "react-native";
import { platformLine } from "@app/ui-native";
import * as BackgroundTask from "expo-background-task";
import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import { appUpdateBackgroundNotice, appUpdateChannel, appVersionFileUrl, duringExternalFlow, loadOnce, NOTIFY_WORDS, now, reportFailure, STOCK_ALERT_WORDS, versionHeaders } from "@app/core";
import { createCheckSources, createNotifySettings, createPushRegistrar, runBackgroundCheck, runWake, versionedFetch,
         type Notice, type NotifyData, type NotifyKind, type UpdateService } from "@app/data";
import { openHeldCopyStore, openNotifyStore, openPushStore, openStockingStore } from "@app/data/spots";
import { notifyPermissionOf, type NotifyControls } from "@app/ui";
import { APP_VERSION, ENDPOINTS, PUSH_URL } from "./config";
import { pushSeam } from "./pushToken";

const TASK = "canifishthis-background-check";
/** (T739) the task a push wake-up starts (expo-notifications' background notification task) */
const PUSH_TASK = "canifishthis-push-wake";
/** minutes; Android's WorkManager floor */
const EVERY_MIN = 15;

const settings = createNotifySettings(openNotifyStore());
/** (v1.1) this build's version file on our server, or null (no channel: a local build, iOS before T88). On the test
 *  update channel the same file name under `test/app/android/` (`deploy/staging/test-updates.mjs app-version`). */
const OWN_CHANNEL = appUpdateChannel({ os: Platform.OS, env: process.env.EXPO_PUBLIC_APP_ENV || "",
                                      distribution: process.env.EXPO_PUBLIC_APP_DISTRIBUTION || null,
                                      apkPage: process.env.EXPO_PUBLIC_DEV_APK_URL || null,
                                      appStoreUrl: process.env.EXPO_PUBLIC_APP_STORE_URL || null });
const OWN_VERSION_FILE = appVersionFileUrl(OWN_CHANNEL,
  { apkPage: process.env.EXPO_PUBLIC_DEV_APK_URL || null, dataBase: ENDPOINTS.base });
/** (owner 2026-11-06) a Play build tells a new version only once Play offers it, and only the foreground check can ask
 *  Play (an Activity), so a Play build has no background new-version notice: Play notifies its own installs. (T888) The
 *  same for an App Store build: its `appstore.json` is written at the TestFlight upload, before the store has the
 *  version, and the App Store tells its own installs. */
const VERSION_FILE = !appUpdateBackgroundNotice(OWN_CHANNEL) ? null : OWN_VERSION_FILE && ENDPOINTS.channel === "test"
  ? `${ENDPOINTS.base}/test/app/android/${OWN_VERSION_FILE.split("/").pop()}` : OWN_VERSION_FILE;
const FETCH = versionedFetch((u, i) => fetch(u, i),
                             versionHeaders(APP_VERSION, { platform: platformLine(), ua: true }));

// (T741) the last copy of each file the check reads, with its ETag: an unchanged file costs a 304
const HELD = { obs: openHeldCopyStore("obs"), manifest: openHeldCopyStore("manifest"), version: openHeldCopyStore("version"),
               stocking: openHeldCopyStore("stocking") };

const KINDS: readonly NotifyKind[] = ["gauges", "stocking", "updates", "app"];

const ensureChannels = loadOnce(async (): Promise<void> => {
  if (Platform.OS !== "android") return;
  await Promise.all([
    Notifications.setNotificationChannelAsync("gauges", { name: NOTIFY_WORDS.channels.gauges.name,
      description: NOTIFY_WORDS.channels.gauges.description, importance: Notifications.AndroidImportance.HIGH }),
    Notifications.setNotificationChannelAsync("updates", { name: NOTIFY_WORDS.channels.updates.name,
      description: NOTIFY_WORDS.channels.updates.description, importance: Notifications.AndroidImportance.DEFAULT }),
    Notifications.setNotificationChannelAsync("stocking", { name: STOCK_ALERT_WORDS.channel.name,
      description: STOCK_ALERT_WORDS.channel.description, importance: Notifications.AndroidImportance.HIGH }),
    Notifications.setNotificationChannelAsync("app", { name: NOTIFY_WORDS.channels.app.name,
      description: NOTIFY_WORDS.channels.app.description, importance: Notifications.AndroidImportance.DEFAULT }),
  ]);
});

/** (T2041) THE KINDS TURNED OFF in Android's settings, or on a notification itself ("turn off this kind"): Android takes one of them
 *  and shows nothing, while the permission still says granted. An iPhone has one switch for the app. */
async function kindsOff(): Promise<readonly NotifyKind[]> {
  if (Platform.OS !== "android") return [];
  const all = await Notifications.getNotificationChannelsAsync();
  return KINDS.filter((k) => all.some((c) => c.id === k && c.importance === Notifications.AndroidImportance.NONE));
}

async function raise(n: Notice): Promise<void> {
  await ensureChannels();
  await Notifications.scheduleNotificationAsync({
    content: { title: n.title, body: n.body, data: n.data as unknown as Record<string, unknown> },
    trigger: Platform.OS === "android" ? { channelId: n.channel } : null,
  });
}

/** what the check reads and raises: one set for the periodic task and the push wake-up */
const CHECK = {
  settings, now, appVersion: APP_VERSION, notify: raise,
  // (T1694) blocked in the phone's settings: Android takes a notification and shows nothing, without a word to the app
  allowed: async () => notifyPermissionOf(await Notifications.getPermissionsAsync()) === "granted",
  kindsOff,
  makeRoom: () => { for (const h of Object.values(HELD)) h.drop(); },
  // (T741) each file by conditional GET with its last copy kept; (T676 item 2) obs held to a feed gate made for THIS
  // run. In @app/data (`createCheckSources`) so a test holds both (review 2026-11-20)
  ...createCheckSources({ fetch: FETCH, alertFeed: ENDPOINTS.alertFeed, stockingFeed: ENDPOINTS.stocking, manifestUrl: ENDPOINTS.manifest, versionFile: VERSION_FILE,
                          appVersion: APP_VERSION, held: HELD, stockingPage: openStockingStore() }),
};

TaskManager.defineTask(TASK, async () => {
  try {
    await runBackgroundCheck(CHECK);
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch (e) {
    // runBackgroundCheck never throws; this is a defect in the glue, said
    reportFailure(e);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

/** (T739) the app's update service, once App has made it (null in a headless start: nothing mounted) */
let wakeUpdates: Pick<UpdateService, "check" | "snapshot"> | null = null;
/** (T739) App hands its update service over (and back, null, when it goes): a push wake-up checks through it */
export function setWakeUpdates(u: Pick<UpdateService, "check" | "snapshot"> | null): void { wakeUpdates = u; }

/** (T739) this build's push: a token seam and our worker's address (none: no task, no token, nothing registered) */
const registrar = pushSeam && PUSH_URL
  ? createPushRegistrar({ seam: pushSeam, url: PUSH_URL, fetch: FETCH, store: openPushStore() }) : null;
if (registrar) {
  TaskManager.defineTask<Notifications.NotificationTaskPayload>(PUSH_TASK, async ({ data, error }) => {
    if (error) { reportFailure(error); return Notifications.BackgroundNotificationTaskResult.Failed; }
    // (Android) a tap on a notification also reaches this task: not a wake-up
    if (data && typeof data === "object" && "actionIdentifier" in data) return Notifications.BackgroundNotificationTaskResult.NoData;
    try {
      const r = await runWake({ ...CHECK, updates: wakeUpdates });
      return r.fired || r.told || r.downloading ? Notifications.BackgroundNotificationTaskResult.NewData
        : Notifications.BackgroundNotificationTaskResult.NoData;
    } catch (e) {
      reportFailure(e);
      return Notifications.BackgroundNotificationTaskResult.Failed;
    }
  });
  Notifications.registerTaskAsync(PUSH_TASK).catch(reportFailure);
}

// a notification raised while the app is open is shown too (the check also runs in the same runtime)
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export const notifications: NotifyControls | null = {
  settings,
  appVersion: VERSION_FILE !== null,
  platform: {
    permission: async () => notifyPermissionOf(await Notifications.getPermissionsAsync()),
    kindsOff,
    ask: async () => {
      await ensureChannels();   // Android 13+: the dialog shows only once a channel exists
      // (T1330 review) the permission dialog is the phone's own flow: its return is not a return from the background
      return notifyPermissionOf(await duringExternalFlow(() => Notifications.requestPermissionsAsync()));
    },
    openSettings: () => { Linking.openSettings().catch(reportFailure); },
    schedule: async (active) => {
      const has = await TaskManager.isTaskRegisteredAsync(TASK);
      if (active && !has) await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: EVERY_MIN });
      if (!active && has) await BackgroundTask.unregisterTaskAsync(TASK);
    },
    ...(registrar ? { push: (active: boolean) => registrar.sync(active), pushStatus: registrar } : {}),
    // (T1116) back to the front from anywhere else (the phone's settings among them): the permission is read again
    onResume: (on) => {
      let was = AppState.currentState;
      const sub = AppState.addEventListener("change", (st) => { if (st === "active" && was !== "active") on(); was = st; });
      return () => sub.remove();
    },
  },
};

const isData = (d: unknown): d is NotifyData =>
  !!d && typeof d === "object" && ["gauge", "update", "app", "stocking"].includes((d as NotifyData).kind);

/** Tell `on` of every tap on one of our notifications: the one that started the app first, then each later one. */
export function onTap(on: (d: NotifyData) => void): () => void {
  const seen = (r: Notifications.NotificationResponse | null) => {
    const d = r?.notification.request.content.data;
    if (isData(d)) on(d);
  };
  seen(Notifications.getLastNotificationResponse());
  Notifications.clearLastNotificationResponse();
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    seen(r);
    Notifications.clearLastNotificationResponse();
  });
  return () => sub.remove();
}

