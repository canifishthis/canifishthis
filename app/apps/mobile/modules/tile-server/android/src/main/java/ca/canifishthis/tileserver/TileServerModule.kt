package ca.canifishthis.tileserver

import android.util.Log
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * (T1155) THE PHONE MAP'S TILE SERVER (Mapbox, every phone build since T1433). The Mapbox map SDK cannot read PMTiles,
 * so this serves the installed archives over http on 127.0.0.1 (see TileHttpServer.kt) and reports, for every tile it
 * serves from a watched archive, the MVT feature ids of the watched source-layers (`onTileIds`): the colouring paints
 * sections by feature id. Nothing starts before the first archive(path).
 *
 * JS surface (all synchronous): archive(path) -> {url, tag}; watch(tag, sourceLayers); stats(); event onTileIds
 * {tag, z, x, y, layers: {name: ids[]}}. NOTES.txt in this folder has the rest.
 *
 * Android blocks cleartext http by default: the Mapbox build needs a network security config allowing 127.0.0.1 (NOTES.txt).
 */
class TileServerModule : Module() {
  private var server: TileServer? = null

  override fun definition() = ModuleDefinition {
    Name("TileServer")
    Events("onTileIds")

    Function("archive") { path: String ->
      val (url, tag) = guard { running().register(path) }
      mapOf("url" to url, "tag" to tag)
    }

    Function("watch") { tag: Int, sourceLayers: List<String> ->
      guard { running().watch(tag, sourceLayers) }
      null
    }

    Function("stats") {
      val st = server?.stats()
      mapOf("requests" to (st?.requests ?: 0L), "bytes" to (st?.bytes ?: 0L), "servedMs" to (st?.servedMs ?: 0.0), "errors" to (st?.errors ?: 0L))
    }

    // the socket may have been closed while the app was away; the style holds our url, so the port must come back
    OnActivityEntersForeground {
      server?.let { s -> Thread { s.revive() }.start() }
    }
  }

  private fun <T> guard(f: () -> T): T = try {
    f()
  } catch (e: TileServerException) {
    throw CodedException("ERR_TILE_SERVER", e.message, e)
  }

  @Synchronized
  private fun running(): TileServer {
    server?.let { return it }
    val s = TileServer(
      log = { Log.w("TileServer", it) },
      onTile = { tag, z, x, y, layers ->
        sendEvent("onTileIds", mapOf("tag" to tag, "z" to z, "x" to x, "y" to y, "layers" to layers.mapValues { it.value.toList() }))
      },
    )
    s.start()
    server = s
    return s
  }
}
