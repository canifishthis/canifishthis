package ca.canifishthis.imageryprobe

import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/**
 * (T1415) ONE MAPBOX SATELLITE TILE, ASKED WITH THE BUILD'S TOKEN (`@app/map/imagery-status` types it). The satellite probe
 * used to ask only `https://api.mapbox.com/`, which answers without a token, so a revoked, rotated, URL-restricted or
 * rate-limited token left the satellite blank while the app said it was there. Here the token the native project holds
 * (T1155: the `mapbox_access_token` string the Maps SDK reads) is added to the tile URL, and only the HTTP STATUS goes back
 * to JavaScript. The token and the URL it was added to are never logged, never put in an error, never returned.
 *
 *   status(url, timeoutMs)  one GET, no cache, on its own thread; the status, or 0 when nothing answered (the network, a
 *                           timeout). Rejects ERR_IMAGERY_PROBE_TOKEN when the build holds no token or the URL is not an
 *                           `https://api.mapbox.com/` one (the token is sent to Mapbox alone).
 */
class ImageryProbeModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ImageryProbe")

    AsyncFunction("status") { url: String, timeoutMs: Int, promise: Promise ->
      if (!url.startsWith(MAPBOX)) {
        promise.reject(TokenRefused("the probe sends the token to $MAPBOX only")); return@AsyncFunction
      }
      val ctx = appContext.reactContext
      val id = ctx?.resources?.getIdentifier("mapbox_access_token", "string", ctx.packageName) ?: 0
      val token = if (id == 0) "" else ctx!!.getString(id).trim()
      if (token.isEmpty()) {
        promise.reject(TokenRefused("this build holds no Mapbox token")); return@AsyncFunction
      }
      // a thread of its own: the request may take timeoutMs, and the modules' shared queue must not wait on it
      Thread {
        var conn: HttpURLConnection? = null
        val status = try {
          val sep = if (url.contains('?')) '&' else '?'
          conn = URL("$url${sep}access_token=${URLEncoder.encode(token, "UTF-8")}").openConnection() as HttpURLConnection
          conn.connectTimeout = timeoutMs
          conn.readTimeout = timeoutMs
          conn.useCaches = false
          // a 3xx is not the tile: read as "down", never followed to some other page that answers 200
          conn.instanceFollowRedirects = false
          conn.responseCode
        } catch (e: Exception) {
          0  // nothing answered; the exception is not passed on (its message may carry the URL, and with it the token)
        } finally {
          conn?.disconnect()
        }
        promise.resolve(status)
      }.start()
    }
  }

  private class TokenRefused(message: String) : CodedException("ERR_IMAGERY_PROBE_TOKEN", message, null)

  companion object {
    private const val MAPBOX = "https://api.mapbox.com/"
  }
}
