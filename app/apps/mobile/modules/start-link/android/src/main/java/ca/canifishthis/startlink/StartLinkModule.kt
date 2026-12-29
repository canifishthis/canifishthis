package ca.canifishthis.startlink

import android.app.Activity
import android.content.Context
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.security.MessageDigest

/**
 * (T2127) WAS THE ACTIVITY'S LINK OPENED ALREADY? Android keeps the link that started a task and hands it out again whenever it makes the
 * screen anew: after it ended the app in the background, days later too, the friend's link opened again over the map. Clearing the link from
 * the activity does not last (the system keeps its own copy), so what was opened is written down: the task's number, which the system keeps
 * for as long as the task stands in Recents, and the link's SHA-256 (never the link: a shared spot's holds its place).
 *
 * A link tapped again is new, also when it is the same one: a new task has a new number, and a tap that reaches a standing task comes
 * through `MainActivity.onNewIntent`, where `plugins/with-new-links.js` makes it the activity's link and marks it (`TAPPED`).
 */
class StartLinkModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("StartLink")

    Function("wasOpened") { url: String ->
      val a = appContext.currentActivity ?: return@Function false
      if (a.intent?.getBooleanExtra(TAPPED, false) == true) return@Function false
      prefs(a).getString(KEY, null) == mark(a, url)
    }

    Function("opened") { url: String ->
      val a = appContext.currentActivity ?: return@Function
      if (a.intent?.dataString == url) a.intent.removeExtra(TAPPED)
      prefs(a).edit().putString(KEY, mark(a, url)).apply()
    }
  }

  private fun prefs(a: Activity) = a.getSharedPreferences("start-link", Context.MODE_PRIVATE)

  private fun mark(a: Activity, url: String): String =
    "${a.taskId} " + MessageDigest.getInstance("SHA-256").digest(url.toByteArray()).joinToString("") { "%02x".format(it) }

  companion object {
    /** the same name in `plugins/with-new-links.js` */
    const val TAPPED = "ca.canifishthis.TAPPED"
    private const val KEY = "opened"
  }
}
