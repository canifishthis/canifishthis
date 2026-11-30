/**
 * (T732) THE FILES BESIDES PHOTOS THE PHONE'S CLOUD BACKUP HOLDS (the plugin's SPOTS + SETTINGS,
 * `apps/mobile/plugins/with-backup-rules.js`): their bytes are counted first (`backupSet.native.ts`). Shared, not a
 * platform pair: the web has no phone backup.
 */
// (T1317) the spots' file, its recovery copy, the converted marker, the folders; the file before 0.11.0 kept one more
// release (T1338)
export const RECORDS = ["spots-v2.spots", "spots-v2.spots.bak", "spots-v2.converted", "folders.json", "spots.spots",
  "spots.spots.bak", "layers.json", "notify.json", "low-data.txt", "crash-reports.txt",
  "run-species.json", "first-run.txt", "walkthrough.txt"];
