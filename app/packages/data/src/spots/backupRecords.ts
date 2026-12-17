/**
 * (T732) THE FILES BESIDES PHOTOS THE PHONE'S CLOUD BACKUP HOLDS (the plugin's SPOTS + SETTINGS,
 * `apps/mobile/plugins/with-backup-rules.js`): their bytes are counted first (`backupSet.native.ts`). Shared, not a
 * platform pair: the web has no phone backup.
 */
// (T1317) the spots' file, its recovery copy, the converted marker, the folders. (T1338) The file before 0.11.0
// (`spots.spots` + `.bak`) is not counted: it is not in the backup any more
export const RECORDS = ["spots-v2.spots", "spots-v2.spots.bak", "spots-v2.converted", "folders.json", "layers.json", "notify.json", "low-data.txt", "crash-reports.txt",
  "run-species.json", "first-run.txt", "walkthrough.txt"];
