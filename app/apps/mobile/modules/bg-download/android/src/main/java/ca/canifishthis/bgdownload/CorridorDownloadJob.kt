package ca.canifishthis.bgdownload

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.os.Build
import android.util.Log
import androidx.annotation.RequiresApi
import androidx.core.app.NotificationCompat

/**
 * (T1549) A SATELLITE DOWNLOAD KEPT GOING AFTER THE APP IS LEFT, AS A USER-INITIATED DATA TRANSFER JOB (Android 14+).
 * The Maps SDK downloads inside the app's own process, so a download stops when Android ends the process. A user-initiated
 * job (`JobInfo.Builder.setUserInitiated(true)`, permission RUN_USER_INITIATED_JOBS, a network constraint) is the system's
 * own way to keep the process alive for a transfer the reader started with a tap: no foreground service, nothing to declare
 * to Play (owner 2026-12-14: "lets switch it please. older phones can just have the download resume when phone opens").
 * It does no download itself; JS (`saver.ts`) owns the download and tells the job what to show.
 *
 * Android 14 requires the job be scheduled while the app is visible: JS calls `start` from the reader's tap (or from the
 * app opening and resuming an unfinished download), so it is. Android 13 and older: no job, no background work at all; the
 * download goes on while the app is open, and the next open resumes it (`saver.start()` lists regions not finished).
 *
 * The notification: the job's `setNotification` gives the shade an ongoing bar with the words JS gives ("42% · 18 of 43 MB");
 * a tap opens the app. When the download ends the job finishes and one notice stays: saved, or not finished. The reader can
 * also stop the app from Android's task manager: that kills the process at once and never calls `onStopJob`; the
 * download resumes when the app is opened. Android's docs give the job no fixed time limit; when the system stops it
 * anyway it is started again where it can be (best effort), and the download resumes on the next open.
 */
@RequiresApi(34)
class CorridorDownloadJob : JobService() {
  // (T1549 review) start/update/end come on the module's threads, onStartJob and onStopJob on the main one: all take the
  // companion's lock, so an update can never post the bar after an end took it down (an ongoing notice left behind)
  override fun onStartJob(params: JobParameters): Boolean = synchronized(Companion) {
    if (!wanted) return@synchronized false   // the download ended before the system started the job
    live = this; liveParams = params
    Log.d("CorridorDL", "job started")
    try {
      setNotification(params, Notices.ONGOING_ID, Notices.last ?: Notices.progress(this, "", "", -1), JOB_END_NOTIFICATION_POLICY_REMOVE)
    } catch (e: Exception) { Log.d("CorridorDL", "setNotification refused: $e") }
    true   // work goes on: JS ends it with `end`
  }

  /** the system stops the job (network gone, time ran out, a device state): while a download is on it asks to be started again (best effort), and says in a notice that the time ran out */
  override fun onStopJob(params: JobParameters): Boolean = synchronized(Companion) {
    Log.d("CorridorDL", "job stopped: reason ${params.stopReason}")
    if (liveParams === params) { live = null; liveParams = null }
    if (params.stopReason == JobParameters.STOP_REASON_TIMEOUT && wanted)   // the bar goes: one word for the reader, replaced by the end notice later
      Notices.post(this, Notices.END_ID, Notices.end(this, Notices.timeoutTitle(this), Notices.timeoutText(this), false))
    wanted   // started again only while a download is on: after `end` or a stop of the app `wanted` is false, and a new process ends the job itself (onStartJob); the download resumes when the app is opened
  }

  companion object {
    private const val JOB_ID = 7491
    @Volatile var live: CorridorDownloadJob? = null
    @Volatile var liveParams: JobParameters? = null
    /** a download is on: `start` came and no `end` yet (a job stopped by the system is scheduled again at the next update) */
    @Volatile var wanted = false

    /** the size the system is told: JS gives a percent, not bytes, so the job's progress is the percent of this (a big corridor is a few hundred MB) */
    private const val ESTIMATE_BYTES = 512L * 1024 * 1024

    private fun scheduler(ctx: Context) = ctx.getSystemService(Context.JOB_SCHEDULER_SERVICE) as JobScheduler

    /** schedule the job; false when the system refuses (the app is not visible, Android 13 or older): the download goes on in the process */
    private fun schedule(ctx: Context): Boolean {
      if (Build.VERSION.SDK_INT < 34) return false
      return try {
        val job = JobInfo.Builder(JOB_ID, ComponentName(ctx, CorridorDownloadJob::class.java))
          .setUserInitiated(true)
          .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
          .setEstimatedNetworkBytes(ESTIMATE_BYTES, 0L)
          .build()
        scheduler(ctx).schedule(job) == JobScheduler.RESULT_SUCCESS
      } catch (e: Exception) { Log.d("CorridorDL", "schedule refused: $e"); false }
    }

    @Synchronized fun start(ctx: Context, channel: String, title: String, text: String, percent: Int, timeoutTitle: String, timeoutText: String) {
      // (T1549) debug lines the test bed's corridor-service diagnostics read (logcat -d): the water's name and the percent only
      Log.d("CorridorDL", "start: $title | $text | $percent")
      Notices.cancel(ctx, Notices.WAIT_ID)   // a download goes on: the Wi-Fi notice goes
      Notices.remember(ctx, channel, timeoutTitle, timeoutText)
      Notices.progress(ctx, title, text, percent)   // kept as the words the job shows when the system starts it
      wanted = true
      if (live == null) schedule(ctx)
    }

    @Synchronized fun update(ctx: Context, title: String, text: String, percent: Int) {
      Log.d("CorridorDL", "update (live=${live != null}): $title | $text | $percent")
      val n = Notices.progress(ctx, title, text, percent)
      val j = live
      val p = liveParams
      if (j != null && p != null) {
        try { j.setNotification(p, Notices.ONGOING_ID, n, JobService.JOB_END_NOTIFICATION_POLICY_REMOVE) } catch (e: Exception) { /* refused */ }
        // tell the system how far this transfer is (it may weigh that when it decides to stop the job)
        if (percent >= 0) try { j.updateTransferredNetworkBytes(p, ESTIMATE_BYTES / 100 * percent, 0L) } catch (e: Exception) { /* not allowed now */ }
      } else if (wanted && Build.VERSION.SDK_INT >= 34 && scheduler(ctx).getPendingJob(JOB_ID) == null) {
        schedule(ctx)   // the system stopped the job and the app is open again: a new one (refused when not visible)
      }
    }

    /** the end: the job finishes, one notice stays (saved, or not finished); none if there is none to show */
    @Synchronized fun end(ctx: Context, title: String?, text: String?, ok: Boolean) {
      Log.d("CorridorDL", "end (live=${live != null}, ok=$ok): $title | $text")
      wanted = false
      val j = live
      val p = liveParams
      live = null; liveParams = null
      if (Build.VERSION.SDK_INT >= 34) scheduler(ctx).cancel(JOB_ID)   // pending or running: a running one is stopped at once
      if (j != null && p != null) try { j.jobFinished(p, false) } catch (e: Exception) { /* already over */ }
      Notices.cancel(ctx, Notices.ONGOING_ID)
      Notices.cancel(ctx, Notices.WAIT_ID)
      if (title != null && text != null) Notices.post(ctx, Notices.END_ID, Notices.end(ctx, title, text, ok))
    }

    /** (T1549, 1.0.1) the download is held for Wi-Fi: the job ends (nothing runs in the background), and one notice stays until a start, an end or a stop takes it down */
    @Synchronized fun hold(ctx: Context, title: String, text: String) {
      Log.d("CorridorDL", "hold: $title | $text")
      end(ctx, null, null, true)
      Notices.post(ctx, Notices.WAIT_ID, Notices.wait(ctx, title, text))
    }
  }
}

/** The notifications of the download: one channel, the ongoing bar, the end notice. Posting with the permission refused does nothing. */
internal object Notices {
  const val ONGOING_ID = 7491
  const val END_ID = 7492
  const val WAIT_ID = 7493
  private const val CHANNEL = "corridor-download"

  fun remember(ctx: Context, channel: String?, timeoutTitle: String?, timeoutText: String?) {
    val p = ctx.getSharedPreferences("bg-download", Context.MODE_PRIVATE).edit()
    if (channel != null) p.putString("fg:channel", channel)
    if (timeoutTitle != null) p.putString("fg:timeoutTitle", timeoutTitle)
    if (timeoutText != null) p.putString("fg:timeoutText", timeoutText)
    p.apply()
  }
  fun timeoutTitle(ctx: Context) = ctx.getSharedPreferences("bg-download", Context.MODE_PRIVATE).getString("fg:timeoutTitle", "") ?: ""
  fun timeoutText(ctx: Context) = ctx.getSharedPreferences("bg-download", Context.MODE_PRIVATE).getString("fg:timeoutText", "") ?: ""

  private fun channel(ctx: Context) {
    if (Build.VERSION.SDK_INT < 26) return
    val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val name = ctx.getSharedPreferences("bg-download", Context.MODE_PRIVATE).getString("fg:channel", "Downloads") ?: "Downloads"
    nm.createNotificationChannel(NotificationChannel(CHANNEL, name, NotificationManager.IMPORTANCE_LOW))
  }

  private fun open(ctx: Context): PendingIntent? {
    val launch = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName) ?: return null
    return PendingIntent.getActivity(ctx, 0, launch, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  /** the bar as last built: a start with no words shows it again */
  @Volatile var last: Notification? = null

  fun progress(ctx: Context, title: String, text: String, percent: Int): Notification {
    channel(ctx)
    val n = NotificationCompat.Builder(ctx, CHANNEL)
      .setSmallIcon(android.R.drawable.stat_sys_download)
      .setContentTitle(title).setContentText(text)
      .setOngoing(true).setOnlyAlertOnce(true).setSilent(true)
      .setProgress(100, if (percent < 0) 0 else percent, percent < 0)
      .setContentIntent(open(ctx)).build()
    last = n
    return n
  }

  fun end(ctx: Context, title: String, text: String, ok: Boolean): Notification {
    channel(ctx)
    return NotificationCompat.Builder(ctx, CHANNEL)
      .setSmallIcon(if (ok) android.R.drawable.stat_sys_download_done else android.R.drawable.stat_notify_error)
      .setContentTitle(title).setContentText(text)
      .setAutoCancel(true).setOnlyAlertOnce(true).setContentIntent(open(ctx)).build()
  }

  /** the notice while a download waits for Wi-Fi: it stays (not ongoing), a tap opens the app, the reader may swipe it away */
  fun wait(ctx: Context, title: String, text: String): Notification {
    channel(ctx)
    return NotificationCompat.Builder(ctx, CHANNEL)
      .setSmallIcon(android.R.drawable.stat_sys_warning)
      .setContentTitle(title).setContentText(text)
      .setAutoCancel(true).setOnlyAlertOnce(true).setSilent(true).setContentIntent(open(ctx)).build()
  }

  @android.annotation.SuppressLint("MissingPermission")
  fun post(ctx: Context, id: Int, n: Notification) {
    try { (ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).notify(id, n) } catch (e: SecurityException) { /* refused: the notice is hidden */ }
  }
  fun cancel(ctx: Context, id: Int) { (ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(id) }
}
