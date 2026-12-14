package ca.canifishthis.bgdownload

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat

/**
 * (T1549) A SATELLITE DOWNLOAD KEPT GOING AFTER THE APP IS CLOSED. The Maps SDK downloads inside the app's process, so a
 * download stops when Android ends the process. This foreground service (type dataSync, `stopWithTask=false`) keeps the
 * process alive while a corridor downloads: after the reader leaves the app or swipes it from the recents list. It does
 * no download itself; JS (`saver.ts`) owns the download and tells the service what to show.
 *
 * The notification: an ongoing bar with the words JS gives ("42% · 18 of 43 MB"); a tap opens the app. When the download
 * ends the service stops and one notice stays: saved, or not finished. If the reader refuses notifications, the service
 * still runs (Android shows the service's task, the notice is hidden): the download goes on.
 *
 * Android 15 stops a dataSync service after about 6 hours (`onTimeout`): it stops cleanly and says so; the download
 * resumes when the app is opened (`saver.start()` lists regions not finished).
 */
class CorridorDownloadService : Service() {
  override fun onBind(intent: Intent?): IBinder? = null

  // (T1549 review) start/update/end come on the module's threads, onStartCommand and onTimeout on the main one: all take
  // the companion's lock, so an update can never post the bar after an end took it down (an ongoing notice left behind)
  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int = synchronized(Companion) {
    // Android requires startForeground() after EVERY startForegroundService(), even for an intent with no extras (a
    // second start, or none): skipping it kills the app after a few seconds. So the bar is always put up first; with no
    // words given it is the last one shown.
    live = this
    val title = intent?.getStringExtra("title")
    val n = if (title != null) {
      Notices.remember(this, intent.getStringExtra("channel"), intent.getStringExtra("timeoutTitle"), intent.getStringExtra("timeoutText"))
      Notices.progress(this, title, intent.getStringExtra("text") ?: "", intent.getIntExtra("percent", -1))
    } else Notices.last ?: Notices.progress(this, "", "", -1)
    try {
      ServiceCompat.startForeground(this, Notices.ONGOING_ID, n,
        if (Build.VERSION.SDK_INT >= 29) ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC else 0)
    } catch (e: Exception) {   // not allowed to start in the foreground: the download goes on in the process
      stopSelf()
      return@synchronized START_NOT_STICKY
    }
    if (cancelled) shutdown(false)   // the download ended before the service came up: do not stay
    START_NOT_STICKY
  }

  /** Android 15: the dataSync allowance (about 6 hours) is used up */
  override fun onTimeout(startId: Int, fgsType: Int) = synchronized(Companion) {
    Notices.post(this, Notices.END_ID, Notices.end(this, Notices.timeoutTitle(this), Notices.timeoutText(this), false))
    shutdown(false)
  }

  /** the end, in the service's own process: the ongoing bar goes, and the notice (if any) stays */
  fun shutdown(keepNotice: Boolean) {
    live = null
    ServiceCompat.stopForeground(this, if (keepNotice) ServiceCompat.STOP_FOREGROUND_DETACH else ServiceCompat.STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  override fun onDestroy() { if (live === this) live = null; super.onDestroy() }

  companion object {
    @Volatile var live: CorridorDownloadService? = null
    /** an end came before the service was up (Android starts it a moment after the call) */
    @Volatile var cancelled = false

    @Synchronized fun start(ctx: Context, channel: String, title: String, text: String, percent: Int, timeoutTitle: String, timeoutText: String) {
      // (T1549) debug lines the test bed's corridor-service diagnostics read (logcat -d): the water's name and the percent only
      Log.d("CorridorDL", "start: $title | $text | $percent")
      val i = Intent(ctx, CorridorDownloadService::class.java)
        .putExtra("channel", channel).putExtra("title", title).putExtra("text", text).putExtra("percent", percent)
        .putExtra("timeoutTitle", timeoutTitle).putExtra("timeoutText", timeoutText)
      Notices.remember(ctx, channel, timeoutTitle, timeoutText)
      cancelled = false
      try { androidx.core.content.ContextCompat.startForegroundService(ctx, i) } catch (e: Exception) { /* not allowed now: the download goes on in the process */ }
    }

    @Synchronized fun update(ctx: Context, title: String, text: String, percent: Int) {
      Log.d("CorridorDL", "update (live=${live != null}): $title | $text | $percent")
      if (live == null) return
      Notices.post(ctx, Notices.ONGOING_ID, Notices.progress(ctx, title, text, percent))
    }

    /** the end: the service stops, one notice stays (saved, or not finished); none if there is none to show */
    @Synchronized fun end(ctx: Context, title: String?, text: String?, ok: Boolean) {
      Log.d("CorridorDL", "end (live=${live != null}, ok=$ok): $title | $text")
      cancelled = live == null
      live?.shutdown(false)
      live = null
      Notices.cancel(ctx, Notices.ONGOING_ID)
      if (title != null && text != null) Notices.post(ctx, Notices.END_ID, Notices.end(ctx, title, text, ok))
    }
  }
}

/** The notifications of the download: one channel, the ongoing bar, the end notice. Posting with the permission refused does nothing. */
internal object Notices {
  const val ONGOING_ID = 7491
  const val END_ID = 7492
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

  @android.annotation.SuppressLint("MissingPermission")
  fun post(ctx: Context, id: Int, n: Notification) {
    try { (ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).notify(id, n) } catch (e: SecurityException) { /* refused: the notice is hidden */ }
  }
  fun cancel(ctx: Context, id: Int) { (ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(id) }
}
