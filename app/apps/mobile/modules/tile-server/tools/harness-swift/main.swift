// (T1155) Mac harness for the Swift readers: `ids <archive> <list>` prints the same lines as tools/reference.mjs;
// `serve <archive>` runs the real HTTP server (curl it); see NOTES.txt.
import CryptoKit
import Foundation

func hex(_ d: some Sequence<UInt8>) -> String { d.map { String(format: "%02x", $0) }.joined() }
let a = CommandLine.arguments
guard a.count >= 3 else { print("usage: harness ids|serve <archive> [list]"); exit(2) }

if a[1] == "ids" {
  let r = try PmTilesReader(path: a[2])
  for line in try String(contentsOfFile: a[3], encoding: .utf8).split(separator: "\n") {
    let p = line.split(separator: "/").map { Int($0)! }
    guard let t = try r.tile(p[0], p[1], p[2]) else { print("\(line)\tnone"); continue }
    let res = try MvtIds.read(t, layers: nil)
    let desc = res.layers.keys.sorted().map { n -> String in
      let ids = res.layers[n]!
      let h = hex(SHA256.hash(data: Data(ids.map(String.init).joined(separator: ",").utf8)).prefix(8))
      return "\(n):\(ids.count):\(res.tooBig > 0 ? "BIG" : h)"
    }.joined(separator: ";")
    print("\(line)\t\(hex(SHA256.hash(data: Data(t))))\t\(desc)")
  }
} else if a[1] == "bench" {
  // (T1445) `bench <archive> <list> [repeats]`: microseconds per tile read + decompress (reads are from the page cache)
  let r = try PmTilesReader(path: a[2])
  let tiles = try String(contentsOfFile: a[3], encoding: .utf8).split(separator: "\n").map { $0.split(separator: "/").map { Int($0)! } }
  let reps = a.count > 4 ? Int(a[4])! : 20
  var bytes = 0
  let t0 = DispatchTime.now().uptimeNanoseconds
  for _ in 0..<reps { for p in tiles { bytes += try r.tile(p[0], p[1], p[2])?.count ?? 0 } }
  let us = Double(DispatchTime.now().uptimeNanoseconds - t0) / 1000 / Double(reps * tiles.count)
  print(String(format: "%.1f us/tile over %d tiles x %d (%d MB decoded)", us, tiles.count, reps, bytes / 1_000_000))
} else if a[1] == "serve" || a[1] == "serve-late" {
  let server = TileServer(log: { FileHandle.standardError.write(Data(($0 + "\n").utf8)) }, onTile: { tag, z, x, y, layers in
    FileHandle.standardError.write(Data("onTileIds tag=\(tag) \(z)/\(x)/\(y) \(layers.mapValues { $0.count })\n".utf8))
  })
  try server.start()
  let (url, tag) = try server.register(path: a[2])
  // serve-late: no watch until stdin says "watch" (T1155: the map asks for tiles before the colouring watches)
  if a[1] == "serve" { try server.watch(tag: tag, layers: ["lake", "stream"]) }
  print(url)
  fflush(stdout)
  // stdin commands: "kill" simulates the listener dying (iOS suspension); "stats"; anything else exits
  while let l = readLine() {
    if l == "kill" { server.simulateListenerDeath(); print("killed"); fflush(stdout) }
    else if l == "revive" { server.revive(); print("revived"); fflush(stdout) }
    else if l == "stats" { print(server.stats()); fflush(stdout) }
    else if l == "watch" { try server.watch(tag: tag, layers: ["lake", "stream"]); print("watched"); fflush(stdout) }
    else { break }
  }
}
