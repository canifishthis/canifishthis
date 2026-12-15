package ca.canifishthis.bgdownload

import android.Manifest
import android.app.DownloadManager
import android.content.Context
import android.net.ConnectivityManager
import android.net.Uri
import android.os.Build
import expo.modules.interfaces.permissions.PermissionsStatus
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.FileInputStream
import java.security.MessageDigest

/**
 * (T298) THE FIRST INSTALL'S BIG FILES, CARRIED BY ANDROID'S OWN DOWNLOAD MANAGER: the tiles, mask, basemap and rule
 * book are handed to the system (`DownloadManager`), which downloads them in its own process — on after the app is
 * swiped away or the screen is off, with its own progress notification, resuming dropped lines, and holding a job
 * "Wi-Fi only" (`setAllowedOverMetered(false)`) until an unmetered network is up. No foreground service, no
 * notification permission (the notification is the download provider's), nothing to declare to Play for THESE files.
 * (T1549) The satellite corridors are a separate path: the Maps SDK downloads in the app's own process, so
 * `CorridorDownloadJob` (a user-initiated data transfer job, Android 14+; no foreground service) keeps that process alive.
 *
 * JS (`@app/data` install.native.ts) owns the policy: it enqueues, polls `jobs()`, and once a job is done `claim`s its
 * file into the install root (a rename, or across file systems (T1590) a move from its end that never holds the file
 * twice, `TailMove`) and checks it with `sha256` (native: ~1 s for
 * the 274 MB basemap, where JS took 23 s) before anything points at it. Files land in the app's own external files
 * folder (`bg-download/`), which the system's downloader may write to without any storage permission.
 */
class BgDownloadModule : Module() {
  private val ctx: Context get() = appContext.reactContext ?: throw IllegalStateException("no context")
  private val dm: DownloadManager get() = ctx.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
  private val prefs get() = ctx.getSharedPreferences("bg-download", Context.MODE_PRIVATE)

  override fun definition() = ModuleDefinition {
    Name("BgDownload")

    // every download this app has with the system (the download manager answers each app for its own only)
    AsyncFunction("jobs") {
      val out = ArrayList<Map<String, Any?>>()
      val wait = networkWait()
      dm.query(DownloadManager.Query()).use { c ->
        while (c.moveToNext()) {
          val id = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_ID))
          // the file the job wrote, still there? (the app's data cleared deletes it; the system's record of the job stays)
          val local = c.getString(c.getColumnIndexOrThrow(DownloadManager.COLUMN_LOCAL_URI))
          val present = local != null && Uri.parse(local).path?.let { File(it).exists() } == true
          val status = statusName(c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS)))
          val metered = prefs.getBoolean("metered:$id", true)
          out.add(mapOf(
            "id" to id.toDouble(),
            "url" to c.getString(c.getColumnIndexOrThrow(DownloadManager.COLUMN_URI)),
            "status" to status,
            "reason" to reasonOf(status, c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON)), metered, wait),
            "bytes" to c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR)).toDouble(),
            "total" to c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES)).toDouble(),
            "metered" to metered,
            "present" to present,
          ))
        }
      }
      out
    }

    // a new job: `name` is its file in bg-download/ (one left there by an earlier job is replaced, not renamed beside)
    AsyncFunction("enqueue") { url: String, name: String, title: String, text: String, metered: Boolean ->
      val dir = ctx.getExternalFilesDir("bg-download") ?: throw IllegalStateException("no external files folder")
      File(dir, name).delete()
      val req = DownloadManager.Request(Uri.parse(url))
        .setTitle(title)
        .setDescription(text)
        .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE)
        .setAllowedOverMetered(metered)
        .setAllowedOverRoaming(metered)
        .setDestinationInExternalFilesDir(ctx, "bg-download", name)
        // the bytes as stored: no transparent gzip (a compressed body has no length to show or resume by)
        .addRequestHeader("Accept-Encoding", "identity")
      val id = dm.enqueue(req)
      prefs.edit().putBoolean("metered:$id", metered).apply()
      id.toDouble()
    }

    AsyncFunction("remove") { id: Double ->
      dm.remove(id.toLong())
      prefs.edit().remove("metered:${id.toLong()}").apply()
    }

    // a finished job's file onto `toUri` (replacing it): a rename where it can be, else (T1590) moved across file systems
    // a chunk at a time from its end (`TailMove`: never the file twice) into `<toUri>.claim`, then renamed onto it; then
    // the job is forgotten. A move stopped part way (killed, rebooted) leaves the job and both halves: the next claim
    // resumes it.
    AsyncFunction("claim") { id: Double, toUri: String ->
      val src = localFile(id.toLong()) ?: throw IllegalStateException("download $id has no file")
      val dest = File(Uri.parse(toUri).path!!)
      dest.parentFile?.mkdirs()
      val moving = File("${dest.path}.claim")
      // a move already under way is finished first (a rename now would leave its moved half in `.claim`)
      val renamed = !moving.exists() && run { if (dest.exists()) dest.delete(); src.renameTo(dest) }
      if (!renamed) {
        if (src.exists()) TailMove.move(src, moving)
        else if (!moving.exists()) throw IllegalStateException("download $id: its file is gone")
        if (dest.exists()) dest.delete()
        if (!moving.renameTo(dest)) throw IllegalStateException("download $id: ${moving.path} could not be renamed onto ${dest.path}")
      }
      dm.remove(id.toLong())
      prefs.edit().remove("metered:${id.toLong()}").apply()
    }

    // (Android 13+) the system shows a download's progress notification only for an app allowed to notify
    AsyncFunction("notificationsAllowed") {
      Build.VERSION.SDK_INT < 33 || appContext.permissions?.hasGrantedPermissions(Manifest.permission.POST_NOTIFICATIONS) == true
    }
    AsyncFunction("askNotifications") { promise: Promise ->
      val perms = appContext.permissions
      if (Build.VERSION.SDK_INT < 33 || perms == null) { promise.resolve(Build.VERSION.SDK_INT < 33); return@AsyncFunction }
      perms.askForPermissions({ r -> promise.resolve(r[Manifest.permission.POST_NOTIFICATIONS]?.status == PermissionsStatus.GRANTED) },
                              Manifest.permission.POST_NOTIFICATIONS)
    }

    // (T1549) the user-initiated job that keeps a satellite download alive after the app is left (see CorridorDownloadJob; Android 14+, none before)
    AsyncFunction("fgStart") { channel: String, title: String, text: String, percent: Int, timeoutTitle: String, timeoutText: String ->
      CorridorDownloadJob.start(ctx, channel, title, text, percent, timeoutTitle, timeoutText)
    }
    AsyncFunction("fgUpdate") { title: String, text: String, percent: Int -> CorridorDownloadJob.update(ctx, title, text, percent) }
    AsyncFunction("fgFinish") { title: String, text: String -> CorridorDownloadJob.end(ctx, title, text, true) }
    AsyncFunction("fgFail") { title: String, text: String -> CorridorDownloadJob.end(ctx, title, text, false) }
    AsyncFunction("fgStop") { CorridorDownloadJob.end(ctx, null, null, true) }
    // asked once, at the first satellite download: never again (Android also stops showing it after two refusals); a refusal is no error
    AsyncFunction("askNotificationsOnce") { promise: Promise ->
      val perms = appContext.permissions
      val asked = prefs.getBoolean("fg:asked", false)
      if (Build.VERSION.SDK_INT < 33 || perms == null) { promise.resolve(Build.VERSION.SDK_INT < 33); return@AsyncFunction }
      if (asked || perms.hasGrantedPermissions(Manifest.permission.POST_NOTIFICATIONS)) {
        promise.resolve(perms.hasGrantedPermissions(Manifest.permission.POST_NOTIFICATIONS)); return@AsyncFunction
      }
      prefs.edit().putBoolean("fg:asked", true).apply()
      perms.askForPermissions({ r -> promise.resolve(r[Manifest.permission.POST_NOTIFICATIONS]?.status == PermissionsStatus.GRANTED) },
                              Manifest.permission.POST_NOTIFICATIONS)
    }

    // the sha256 of a file, hex
    AsyncFunction("sha256") { uri: String ->
      val md = MessageDigest.getInstance("SHA-256")
      val buf = ByteArray(1 shl 20)
      FileInputStream(File(Uri.parse(uri).path!!)).use { s ->
        while (true) { val n = s.read(buf); if (n < 0) break; md.update(buf, 0, n) }
      }
      md.digest().joinToString("") { "%02x".format(it) }
    }
  }

  private fun localFile(id: Long): File? {
    dm.query(DownloadManager.Query().setFilterById(id)).use { c ->
      if (!c.moveToFirst()) return null
      val local = c.getString(c.getColumnIndexOrThrow(DownloadManager.COLUMN_LOCAL_URI)) ?: return null
      return Uri.parse(local).path?.let { File(it) }
    }
  }

  /**
   * (T1310) THE NETWORK'S WORD ON A WAITING JOB, as the iPhone's module gives it: the download manager schedules a job
   * whose network rule is not met (a Wi-Fi-only job on mobile data, no network at all) through the system's job
   * scheduler and reports it PENDING with reason 0, the same as a job it parked — so the app took a Wi-Fi wait longer
   * than its stuck time (10 min) for a stuck job, queued it again from zero and failed the update after ~30 min (the
   * T1310 emulator run, 2026-11-30). Read from the active network: 2 none, 3 metered (`DownloadManager`'s
   * PAUSED_WAITING_FOR_NETWORK / PAUSED_QUEUED_FOR_WIFI, which JS's `waitsForNetwork` already reads), null otherwise.
   */
  private fun networkWait(): Int? {
    val cm = ctx.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
    if (cm.activeNetwork == null) return 2
    return if (cm.isActiveNetworkMetered) 3 else null
  }

  /** A job not done, and not already given a reason of its own, waits for the network when the network says so. */
  private fun reasonOf(status: String, reason: Int, metered: Boolean, wait: Int?): Int = when {
    status != "pending" && status != "paused" && status != "running" -> reason
    reason == 2 || reason == 3 -> reason
    wait == 2 -> 2
    wait == 3 && !metered -> 3
    else -> reason
  }

  private fun statusName(s: Int): String = when (s) {
    DownloadManager.STATUS_PENDING -> "pending"
    DownloadManager.STATUS_RUNNING -> "running"
    DownloadManager.STATUS_PAUSED -> "paused"
    DownloadManager.STATUS_SUCCESSFUL -> "done"
    else -> "failed"
  }
}
