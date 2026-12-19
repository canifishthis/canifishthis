import Foundation
import Security

// (T1155) The loopback HTTP server: GET /<secret>/<tag>.json (TileJSON) and /<secret>/<tag>/{z}/{x}/{y}.mvt (the tile,
// decompressed), for the Mapbox SDK that cannot read PMTiles. BSD sockets, so it also runs under plain `swiftc` on the
// Mac (tools/harness-swift). One request per connection (Connection: close); 4 worker threads.

final class TileServer {
  struct Stats {
    var requests = 0
    var bytes = 0
    var servedMs = 0.0
    var errors = 0
  }

  private let log: (String) -> Void
  /// (tag, z, x, y, ids per watched layer) for each served tile of a watched archive
  private let onTile: (Int, Int, Int, Int, [String: [Int]]) -> Void
  private let secret: String
  private let lock = NSLock()
  private var listenFd: Int32 = -1
  private var port: UInt16 = 0
  private var generation = 0
  private var archives: [Int: PmTilesReader] = [:]
  private var tags: [String: Int] = [:]
  private var watched: [Int: Set<String>] = [:]
  /// (T1155) each archive's tiles served so far, first served first (at most `replayMax`): `watch` reports them again
  private var served: [Int: [UInt64]] = [:]
  private var servedSet: [Int: Set<UInt64>] = [:]
  /// tiles kept per archive for a watch's replay: a phone screen is ~30, a pan's worth a few hundred
  private let replayMax = 2048
  private var counters = Stats()
  private let queue = NSCondition()
  private var pending: [Int32] = []
  private var workersStarted = false

  init(log: @escaping (String) -> Void, onTile: @escaping (Int, Int, Int, Int, [String: [Int]]) -> Void) {
    self.log = log
    self.onTile = onTile
    var raw = [UInt8](repeating: 0, count: 16)
    precondition(SecRandomCopyBytes(kSecRandomDefault, 16, &raw) == errSecSuccess, "no random bytes")
    secret = raw.map { String(format: "%02x", $0) }.joined()
  }

  // MARK: listener

  func start() throws {
    lock.lock()
    defer { lock.unlock() }
    try bindLocked()
    if !workersStarted {
      workersStarted = true
      for i in 0..<4 {
        let t = Thread { [weak self] in self?.work() }
        t.name = "tile-server-\(i)"
        t.start()
      }
    }
  }

  /// bind 127.0.0.1 on `port` (0 = the OS picks, the first time; the same port after) and start accepting
  private func bindLocked() throws {
    let fd = socket(AF_INET, SOCK_STREAM, 0)
    guard fd >= 0 else { throw TileServerError(message: "tile server: socket failed (\(String(cString: strerror(errno))))") }
    var one: Int32 = 1
    setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &one, socklen_t(MemoryLayout<Int32>.size))
    var addr = sockaddr_in()
    addr.sin_family = sa_family_t(AF_INET)
    addr.sin_port = port.bigEndian
    addr.sin_addr = in_addr(s_addr: UInt32(0x7f00_0001).bigEndian)
    let bound = withUnsafePointer(to: &addr) {
      $0.withMemoryRebound(to: sockaddr.self, capacity: 1) { bind(fd, $0, socklen_t(MemoryLayout<sockaddr_in>.size)) }
    }
    guard bound == 0, listen(fd, 64) == 0 else {
      let why = String(cString: strerror(errno))
      close(fd)
      throw TileServerError(message: "tile server: cannot listen on 127.0.0.1:\(port) (\(why))")
    }
    var got = sockaddr_in()
    var len = socklen_t(MemoryLayout<sockaddr_in>.size)
    _ = withUnsafeMutablePointer(to: &got) {
      $0.withMemoryRebound(to: sockaddr.self, capacity: 1) { getsockname(fd, $0, &len) }
    }
    port = UInt16(bigEndian: got.sin_port)
    listenFd = fd
    generation += 1
    let gen = generation
    let t = Thread { [weak self] in self?.acceptLoop(fd, gen) }
    t.name = "tile-server-accept"
    t.start()
  }

  private func acceptLoop(_ fd: Int32, _ gen: Int) {
    var aborted = 0
    while true {
      let c = accept(fd, nil, nil)
      if c < 0 {
        let err = errno
        // (T1155 review) the generation first, on EVERY error: once a newer listener owns the port, this loop's fd number
        // may already be another socket's, and a defunct listener answering ECONNABORTED for ever must not spin
        lock.lock()
        let current = gen == generation
        lock.unlock()
        if !current { return }
        if err == EINTR { continue }
        if err == ECONNABORTED && aborted < 100 { aborted += 1; continue }
        log("tile server: accept failed (\(String(cString: strerror(err)))); rebinding 127.0.0.1:\(port)")
        rebind(after: gen)
        return
      }
      aborted = 0
      var one: Int32 = 1
      setsockopt(c, SOL_SOCKET, SO_NOSIGPIPE, &one, socklen_t(MemoryLayout<Int32>.size))
      var tv = timeval(tv_sec: 5, tv_usec: 0)
      setsockopt(c, SOL_SOCKET, SO_RCVTIMEO, &tv, socklen_t(MemoryLayout<timeval>.size))
      setsockopt(c, SOL_SOCKET, SO_SNDTIMEO, &tv, socklen_t(MemoryLayout<timeval>.size))
      queue.lock()
      pending.append(c)
      queue.signal()
      queue.unlock()
    }
  }

  /// the listener died (iOS closes sockets of a suspended app): bind the SAME port again, retrying a while
  private func rebind(after gen: Int) {
    for attempt in 0..<20 {
      lock.lock()
      if gen != generation { lock.unlock(); return }
      if listenFd >= 0 { close(listenFd); listenFd = -1 }
      do {
        try bindLocked()
        lock.unlock()
        log("tile server: listening again on 127.0.0.1:\(port) (attempt \(attempt + 1))")
        return
      } catch {
        lock.unlock()
        log("tile server: \(error)")
        Thread.sleep(forTimeInterval: 0.5)
      }
    }
    log("tile server: gave up rebinding 127.0.0.1:\(port)")
    bump { $0.errors += 1 }
  }

  /// Call when the app returns to the foreground: if nothing answers on our port, bind it again.
  func revive() {
    lock.lock()
    let p = port
    let gen = generation
    lock.unlock()
    guard p != 0 else { return }
    let probe = socket(AF_INET, SOCK_STREAM, 0)
    var addr = sockaddr_in()
    addr.sin_family = sa_family_t(AF_INET)
    addr.sin_port = p.bigEndian
    addr.sin_addr = in_addr(s_addr: UInt32(0x7f00_0001).bigEndian)
    let r = withUnsafePointer(to: &addr) {
      $0.withMemoryRebound(to: sockaddr.self, capacity: 1) { connect(probe, $0, socklen_t(MemoryLayout<sockaddr_in>.size)) }
    }
    close(probe)
    if r != 0 {
      log("tile server: nothing answers on 127.0.0.1:\(p); rebinding")
      rebind(after: gen)
    }
  }

  /// for the Mac harness: close the listening socket from outside, as iOS does to a suspended app
  func simulateListenerDeath() {
    lock.lock()
    if listenFd >= 0 { close(listenFd); listenFd = -1 }   // -1: `rebind` must not close the number again (a client's by then)
    lock.unlock()
  }

  // MARK: archives

  /// Registers (or re-registers, when the file changed) the archive at `path`; the TileJSON url and the tag.
  func register(path rawPath: String) throws -> (url: String, tag: Int) {
    let path = rawPath.hasPrefix("file://") ? (URL(string: rawPath)?.path ?? String(rawPath.dropFirst(7))) : rawPath
    lock.lock()
    let known = tags[path].flatMap { t in archives[t].map { (t, $0) } }
    let listening = port != 0
    lock.unlock()
    guard listening else { throw TileServerError(message: "tile server is not started") }
    var st = stat()
    if let (tag, old) = known, stat(path, &st) == 0, old.size == UInt64(st.st_size),
      old.mtime == Double(st.st_mtimespec.tv_sec) + Double(st.st_mtimespec.tv_nsec) / 1e9
    {
      return (jsonUrl(tag), tag)
    }
    let reader = try PmTilesReader(path: path)
    lock.lock()
    defer { lock.unlock() }
    let tag = tags[path] ?? (archives.keys.max() ?? 0) + 1
    tags[path] = tag
    archives[tag] = reader
    served[tag] = nil; servedSet[tag] = nil   // another file: the old one's tiles are not its tiles
    return (jsonUrl(tag), tag)
  }

  /// caller holds `lock` or does not need it consistent: the port only changes at a rebind, to the same number
  private func jsonUrl(_ tag: Int) -> String { "http://127.0.0.1:\(port)/\(secret)/\(tag).json" }

  /// (T1155, the 2026-12-03 emulator run) From now on report every served tile of `tag`, AND report again, off the
  /// caller's thread, every tile of it served before: the map asks for the tiles in view as soon as its style loads,
  /// before the colouring's watch, and keeps them, never asking again (seen on Android: 8 requests before the watch,
  /// then no event). The colouring's contract (as MapLibre's binding had it before T1433): a watch sends every tile's ids again.
  func watch(tag: Int, layers: [String]) throws {
    lock.lock()
    guard let r = archives[tag] else {
      lock.unlock()
      throw TileServerError(message: "watch: no archive has tag \(tag)")
    }
    let set = Set(layers)
    watched[tag] = set
    let keys = served[tag] ?? []
    lock.unlock()
    if keys.isEmpty { return }
    DispatchQueue.global(qos: .utility).async { [self] in
      for k in keys {
        let z = Int(k >> 52), x = Int((k >> 26) & 0x3FFFFFF), y = Int(k & 0x3FFFFFF)
        do {
          guard let tile = try r.tile(z, x, y) else { continue }
          report(tag, r, z, x, y, tile, set)
        } catch {
          bump { $0.errors += 1 }
          log("tile server: \(r.path) \(z)/\(x)/\(y): replay failed (\(error))")
        }
      }
    }
  }

  private func remember(_ tag: Int, _ z: Int, _ x: Int, _ y: Int) {
    let k = (UInt64(z) << 52) | (UInt64(x) << 26) | UInt64(y)
    lock.lock()
    defer { lock.unlock() }
    // in place (`default:`), never a copy of the list per request; a tile seen again is not moved (a replay order only)
    if servedSet[tag, default: []].insert(k).inserted {
      served[tag, default: []].append(k)
      if served[tag]!.count > replayMax { servedSet[tag]!.remove(served[tag]!.removeFirst()) }
    }
  }

  /// One served tile's ids to the watcher (`onTile`); an unreadable tile or an id above 2^53 is counted and logged.
  private func report(_ tag: Int, _ r: PmTilesReader, _ z: Int, _ x: Int, _ y: Int, _ tile: [UInt8], _ layers: Set<String>) {
    do {
      let ids = try MvtIds.read(tile, layers: layers)
      if ids.tooBig > 0 {
        bump { $0.errors += 1 }
        log("tile server: \(r.path) \(z)/\(x)/\(y): \(ids.tooBig) feature id(s) above 2^53 left out")
      }
      onTile(tag, z, x, y, ids.layers)
    } catch {
      bump { $0.errors += 1 }
      log("tile server: \(r.path) \(z)/\(x)/\(y): ids unreadable (\(error)); tile still served")
    }
  }

  func stats() -> Stats {
    lock.lock()
    defer { lock.unlock() }
    return counters
  }

  private func bump(_ f: (inout Stats) -> Void) {
    lock.lock()
    f(&counters)
    lock.unlock()
  }

  // MARK: requests

  private func work() {
    while true {
      queue.lock()
      while pending.isEmpty { queue.wait() }
      let c = pending.removeFirst()
      queue.unlock()
      serve(c)
      close(c)
    }
  }

  private func readHead(_ c: Int32) -> String? {
    var buf = [UInt8](repeating: 0, count: 8192)
    var n = 0
    while n < buf.count {
      let r = buf.withUnsafeMutableBytes { recv(c, $0.baseAddress! + n, $0.count - n, 0) }
      if r <= 0 { return nil }
      n += r
      if n >= 4, (0...(n - 4)).contains(where: { buf[$0] == 13 && buf[$0 + 1] == 10 && buf[$0 + 2] == 13 && buf[$0 + 3] == 10 }) { break }
    }
    return String(decoding: buf[0..<n], as: UTF8.self)
  }

  private func serve(_ c: Int32) {
    guard let head = readHead(c) else { return }  // a probe (revive) or a dead client
    let t0 = DispatchTime.now().uptimeNanoseconds
    let line = head.prefix { $0 != "\r" && $0 != "\n" }.split(separator: " ", omittingEmptySubsequences: true)
    let (status, type, body) = line.count >= 2 ? respond(String(line[0]), String(line[1])) : (400, "text/plain", Data())
    var out = "HTTP/1.1 \(status) \(reason(status))\r\nConnection: close\r\nCache-Control: no-store\r\n"
    if status == 405 { out += "Allow: GET\r\n" }
    if status != 204 { out += "Content-Type: \(type)\r\nContent-Length: \(body.count)\r\n" }
    out += "\r\n"
    var sent = send(all: c, Data(out.utf8))
    if sent && !body.isEmpty { sent = send(all: c, body) }
    let ms = Double(DispatchTime.now().uptimeNanoseconds - t0) / 1e6
    bump {
      $0.requests += 1
      $0.bytes += body.count
      $0.servedMs += ms
      if !sent { $0.errors += 1 }
    }
  }

  private func send(all c: Int32, _ d: Data) -> Bool {
    var off = 0
    return d.withUnsafeBytes { p in
      while off < d.count {
        let n = Foundation.send(c, p.baseAddress! + off, d.count - off, 0)
        if n < 0 && errno == EINTR { continue }
        if n <= 0 { return false }
        off += n
      }
      return true
    }
  }

  private func reason(_ s: Int) -> String {
    switch s {
    case 200: return "OK"
    case 204: return "No Content"
    case 400: return "Bad Request"
    case 404: return "Not Found"
    case 405: return "Method Not Allowed"
    default: return "Internal Server Error"
    }
  }

  private func respond(_ method: String, _ target: String) -> (Int, String, Data) {
    guard method == "GET" else { return (405, "text/plain", Data()) }
    let pathOnly = target.split(separator: "?", maxSplits: 1, omittingEmptySubsequences: false).first.map(String.init) ?? ""
    let parts = pathOnly.split(separator: "/", omittingEmptySubsequences: false).map(String.init)
    // T1445: `?quiet=1` is the app's own JS reading a tile (route lines, corridors): served, but never remembered for the
    // watch's replay and never reported as a tile the map holds
    let quiet = target.split(separator: "?", maxSplits: 1, omittingEmptySubsequences: false).dropFirst().first
      .map { $0.split(separator: "&").contains("quiet=1") } ?? false
    guard parts.count >= 3, parts[0] == "", parts[1] == secret else { return (404, "text/plain", Data()) }
    lock.lock()
    let port = self.port
    lock.unlock()
    if parts.count == 3, parts[2].hasSuffix(".json"), let tag = Int(parts[2].dropLast(5)), let r = reader(tag) {
      do {
        let tmpl = "http://127.0.0.1:\(port)/\(secret)/\(tag)/{z}/{x}/{y}.mvt"
        return (200, "application/json", try r.tileJson(tilesTemplate: tmpl))
      } catch {
        return fail("tilejson of \(r.path): \(error)")
      }
    }
    guard parts.count == 6, let tag = Int(parts[2]), let z = Int(parts[3]), let x = Int(parts[4]), parts[5].hasSuffix(".mvt"),
      let y = Int(parts[5].dropLast(4)), z >= 0, z <= 26, x >= 0, y >= 0, x < 1 << z, y < 1 << z, let r = reader(tag)
    else { return (404, "text/plain", Data()) }
    do {
      guard let tile = try r.tile(z, x, y) else { return (204, "", Data()) }
      if quiet { return (200, "application/x-protobuf", Data(tile)) }
      remember(tag, z, x, y)
      lock.lock()
      let layers = watched[tag]
      lock.unlock()
      if let layers { report(tag, r, z, x, y, tile, layers) }
      return (200, "application/x-protobuf", Data(tile))
    } catch {
      return fail("\(r.path) \(z)/\(x)/\(y): \(error)")
    }
  }

  private func fail(_ msg: String) -> (Int, String, Data) {
    bump { $0.errors += 1 }
    log("tile server: \(msg)")
    return (500, "text/plain", Data(msg.utf8))
  }

  private func reader(_ tag: Int) -> PmTilesReader? {
    lock.lock()
    defer { lock.unlock() }
    return archives[tag]
  }
}
