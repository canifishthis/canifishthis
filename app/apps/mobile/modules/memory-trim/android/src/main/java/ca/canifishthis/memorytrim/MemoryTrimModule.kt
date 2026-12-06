package ca.canifishthis.memorytrim

import android.content.ComponentCallbacks2
import android.content.Context
import android.content.res.Configuration
import android.util.Log
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * (T360) WHEN ANDROID ASKS FOR MEMORY BACK (`onTrimMemory`), nothing in the app answered: React Native only runs a Hermes
 * GC. On a trim this module (1) asks the allocator to give freed pages back to the OS (`memorytrim.cpp`, mallopt
 * M_PURGE_ALL / M_PURGE) and (2) sends the level to JS as a `trim` event (`src/memoryTrim.ts`: the release's SQLite page
 * caches are shrunk). (T1433) Until MapLibre left the phones this module also told MapLibre's MapView to trim, by class
 * name; Mapbox builds already reported `maps: 0` (no such view). Whether the Maps SDK trims itself on this signal is not
 * verified.
 */
class MemoryTrimModule : Module() {
  private var callbacks: ComponentCallbacks2? = null

  /** 2: everything purged (M_PURGE_ALL), 1: the larger part (M_PURGE), 0: the allocator refused. */
  private external fun purge(): Int

  companion object {
    /** The library loaded (a missing one is said in every trim event as `purged: -1`, never a crash) */
    private val loaded: Boolean = try { System.loadLibrary("memorytrim"); true }
      catch (e: UnsatisfiedLinkError) { Log.w("MemoryTrim", "libmemorytrim did not load", e); false }
  }

  override fun definition() = ModuleDefinition {
    Name("MemoryTrim")
    Events("trim")

    OnCreate {
      val ctx = appContext.reactContext?.applicationContext ?: return@OnCreate
      val cb = object : ComponentCallbacks2 {
        override fun onTrimMemory(level: Int) {
          // RUNNING_MODERATE (5) and up, foreground or not; UI_HIDDEN (20) and the background levels too
          if (level < ComponentCallbacks2.TRIM_MEMORY_RUNNING_MODERATE) return
          val purged = if (loaded) purge() else -1
          Log.i("MemoryTrim", "trim level $level: purge $purged")
          sendEvent("trim", mapOf("level" to level, "purged" to purged))
        }
        override fun onConfigurationChanged(newConfig: Configuration) {}
        @Deprecated("onTrimMemory") override fun onLowMemory() {}
      }
      ctx.registerComponentCallbacks(cb)
      callbacks = cb
    }

    OnDestroy {
      val ctx = appContext.reactContext?.applicationContext
      callbacks?.let { ctx?.unregisterComponentCallbacks(it) }
      callbacks = null
    }
  }
}
