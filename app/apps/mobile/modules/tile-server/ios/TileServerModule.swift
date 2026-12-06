import ExpoModulesCore
import Foundation

/*
 * (T1155) THE PHONE MAP'S TILE SERVER (Mapbox, every phone build since T1433). The Mapbox map SDK cannot read PMTiles,
 * so this serves the installed archives over http on 127.0.0.1 (see TileHttpServer.swift) and reports, for every tile it
 * serves from a watched archive, the MVT feature ids of the watched source-layers (`onTileIds`): the colouring paints
 * sections by feature id. Nothing starts before the first archive(path).
 *
 * JS surface (all synchronous): archive(path) -> {url, tag}; watch(tag, sourceLayers); stats(); event onTileIds
 * {tag, z, x, y, layers: {name: ids[]}}. NOTES.txt in this folder has the rest.
 */
public class TileServerModule: Module {
  private var server: TileServer?

  public func definition() -> ModuleDefinition {
    Name("TileServer")
    Events("onTileIds")

    Function("archive") { (path: String) throws -> [String: Any] in
      let s = try self.running()
      do {
        let (url, tag) = try s.register(path: path)
        return ["url": url, "tag": tag]
      } catch let e as TileServerError {
        throw Exception(name: "TileServerError", description: e.message)
      }
    }

    Function("watch") { (tag: Int, sourceLayers: [String]) throws in
      do {
        try self.running().watch(tag: tag, layers: sourceLayers)
      } catch let e as TileServerError {
        throw Exception(name: "TileServerError", description: e.message)
      }
    }

    Function("stats") { () -> [String: Any] in
      let st = self.server?.stats() ?? TileServer.Stats()
      return ["requests": st.requests, "bytes": st.bytes, "servedMs": st.servedMs, "errors": st.errors]
    }

    // iOS closes the sockets of a suspended app; the style holds our url, so the port must come back
    OnAppEntersForeground {
      if let s = self.server { DispatchQueue.global().async { s.revive() } }
    }
  }

  private func running() throws -> TileServer {
    if let s = server { return s }
    let s = TileServer(
      log: { NSLog("%@", $0) },
      onTile: { [weak self] tag, z, x, y, layers in
        self?.sendEvent("onTileIds", ["tag": tag, "z": z, "x": x, "y": y, "layers": layers])
      })
    do { try s.start() } catch let e as TileServerError { throw Exception(name: "TileServerError", description: e.message) }
    server = s
    return s
  }
}
