package ca.canifishthis.backexclusion

import android.content.Context
import android.graphics.Rect
import android.os.Build
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.views.ExpoView

/**
 * (T2158) A PLACE WHERE ANDROID'S BACK SWIPE DOES NOT BEGIN. Its strip is 30 dp at both sides of the screen, up to 50 dp where the
 * person made it wider, and a slide that begins in it is taken from the app: the satellite window closed when an end of its bar was slid.
 * This empty view tells Android its own rectangle (`systemGestureExclusionRects`); Android follows it as it scrolls, and honours 200 dp of
 * each side. Before Android 10 there is no such swipe. `@app/map/back-exclusion` draws it.
 */
class BackExclusionModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("BackExclusion")
    View(BackExclusionView::class) {}
  }
}

class BackExclusionView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) systemGestureExclusionRects = listOf(Rect(0, 0, w, h))
  }
}
