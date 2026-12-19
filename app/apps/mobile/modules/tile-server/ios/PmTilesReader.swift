import Compression
import Foundation

// (T1155) A local PMTiles v3 archive, read by byte range. No ExpoModulesCore here: this file and MvtIds.swift also
// compile under plain `swiftc` on the Mac (tools/harness-swift), where they are checked against the JS reference.

struct TileServerError: Error, CustomStringConvertible {
  let message: String
  var description: String { message }
}

enum Gzip {
  /// RFC 1952 gzip, one member: the header is walked by hand, the deflate body goes to Apple's raw-deflate decoder, and
  /// the trailer's ISIZE is the exact output size (a mismatch throws).
  static func inflate(_ d: [UInt8]) throws -> [UInt8] {
    guard d.count >= 18, d[0] == 0x1f, d[1] == 0x8b, d[2] == 8 else { throw TileServerError(message: "not gzip data") }
    let flg = d[3]
    var pos = 10
    if flg & 4 != 0 {
      pos += 2 + (Int(d[pos]) | Int(d[pos + 1]) << 8)
    }
    for bit: UInt8 in [8, 16] where flg & bit != 0 {
      while pos < d.count && d[pos] != 0 { pos += 1 }
      pos += 1
    }
    if flg & 2 != 0 { pos += 2 }
    let end = d.count - 8
    guard pos <= end else { throw TileServerError(message: "truncated gzip header") }
    let isize = Int(d[d.count - 4]) | Int(d[d.count - 3]) << 8 | Int(d[d.count - 2]) << 16 | Int(d[d.count - 1]) << 24
    if isize == 0 { return [] }
    var out = [UInt8](repeating: 0, count: isize)
    let n = d.withUnsafeBufferPointer { src in
      out.withUnsafeMutableBufferPointer { dst in
        compression_decode_buffer(dst.baseAddress!, isize, src.baseAddress! + pos, end - pos, nil, COMPRESSION_ZLIB)
      }
    }
    guard n == isize else { throw TileServerError(message: "gzip body is \(n) bytes, its trailer says \(isize)") }
    return out
  }
}

/// (T1445) PMTiles compression 3. Apple's Compression framework decodes brotli (iOS 15+) but a brotli stream carries no
/// size, so the output buffer grows until the decoder stops short of it.
enum Brotli {
  static func decode(_ b: [UInt8]) throws -> [UInt8] {
    if b.isEmpty { return [] }
    var cap = max(b.count * 6, 4096)
    while cap <= 1 << 28 {
      var out = [UInt8](repeating: 0, count: cap)
      let n = b.withUnsafeBufferPointer { src in
        out.withUnsafeMutableBufferPointer { dst in
          compression_decode_buffer(dst.baseAddress!, cap, src.baseAddress!, b.count, nil, COMPRESSION_BROTLI)
        }
      }
      guard n > 0 else { throw TileServerError(message: "not valid brotli data") }
      if n < cap { return Array(out[0..<n]) }
      cap *= 4
    }
    throw TileServerError(message: "brotli tile larger than 256 MB")
  }
}

struct PmDirectory {
  var tileId: [UInt64] = []
  var runLength: [UInt64] = []
  var length: [UInt64] = []
  var offset: [UInt64] = []

  /// the JS reference `findTile`
  func find(_ id: UInt64) -> Int? {
    var m = 0
    var n = tileId.count - 1
    while m <= n {
      let k = (n + m) >> 1
      if id > tileId[k] { m = k + 1 } else if id < tileId[k] { n = k - 1 } else { return k }
    }
    if n >= 0 {
      if runLength[n] == 0 { return n }
      if id - tileId[n] < runLength[n] { return n }
    }
    return nil
  }
}

private struct Varints {
  let b: [UInt8]
  var pos = 0
  init(_ b: [UInt8]) { self.b = b }
  mutating func next() throws -> UInt64 {
    var r: UInt64 = 0
    var shift: UInt64 = 0
    while true {
      guard pos < b.count else { throw TileServerError(message: "truncated directory") }
      let c = b[pos]
      pos += 1
      r |= UInt64(c & 0x7f) << shift
      if c < 0x80 { return r }
      shift += 7
      if shift > 63 { throw TileServerError(message: "varint longer than 10 bytes") }
    }
  }
}

enum PmTiles {
  /// The Hilbert tile id over all zooms: the JS reference `zxyToTileId`, line for line.
  static func tileId(_ z: Int, _ x: Int, _ y: Int) throws -> UInt64 {
    guard z >= 0, z <= 26 else { throw TileServerError(message: "zoom \(z) is outside 0...26") }
    guard x >= 0, y >= 0, x < 1 << z, y < 1 << z else { throw TileServerError(message: "tile x/y outside zoom \(z)") }
    if z == 0 { return 0 }
    var acc = ((1 << z) * (1 << z) - 1) / 3
    var a = z - 1
    var tx = x
    var ty = y
    var s = 1 << a
    while s > 0 {
      let rx = tx & s
      let ry = ty & s
      acc += ((3 * rx) ^ ry) * (1 << a)
      if ry == 0 {
        if rx != 0 { (tx, ty) = (s - 1 - ty, s - 1 - tx) } else { (tx, ty) = (ty, tx) }
      }
      a -= 1
      s >>= 1
    }
    return UInt64(acc)
  }

  static func parseDirectory(_ b: [UInt8]) throws -> PmDirectory {
    var c = Varints(b)
    let n = Int(try c.next())
    guard n >= 0, n <= b.count else { throw TileServerError(message: "directory claims \(n) entries in \(b.count) bytes") }
    var d = PmDirectory()
    var last: UInt64 = 0
    for _ in 0..<n { last += try c.next(); d.tileId.append(last) }
    for _ in 0..<n { d.runLength.append(try c.next()) }
    for _ in 0..<n { d.length.append(try c.next()) }
    for i in 0..<n {
      let v = try c.next()
      if v == 0 && i > 0 { d.offset.append(d.offset[i - 1] + d.length[i - 1]) } else { d.offset.append(v &- 1) }
    }
    return d
  }

  static func decompress(_ b: [UInt8], _ kind: Int, zstd: ZstdTiles? = nil) throws -> [UInt8] {
    switch kind {
    case 0, 1: return b
    case 2: return try Gzip.inflate(b)
    case 3: return try Brotli.decode(b)
    case 4:  // T1445: zstd with the archive's dictionary
      guard let z = zstd else { throw TileServerError(message: "zstd tile without a dictionary") }
      return try z.decode(b)
    default: throw TileServerError(message: "compression \(kind) is not supported")
    }
  }
}

final class PmTilesReader {
  let path: String
  let size: UInt64
  let mtime: Double
  let minZoom: Int
  let maxZoom: Int
  private let fd: Int32
  private let rootOffset: UInt64
  private let rootLength: UInt64
  private let leafOffset: UInt64
  private let dataOffset: UInt64
  private let internalCompression: Int
  private let tileCompression: Int
  private let tileJsonFull: [String: Any]
  private let zstd: ZstdTiles?
  private let lock = NSLock()
  private var dirs: [UInt64: PmDirectory] = [:]
  private var dirOrder: [UInt64] = []
  private static let maxDirs = 64

  /// Opens and validates `path`; throws a message naming the path and the reason.
  init(path: String) throws {
    func fail(_ why: String) -> TileServerError { TileServerError(message: "\(path): \(why)") }
    var st = stat()
    guard stat(path, &st) == 0 else { throw fail("cannot open (\(String(cString: strerror(errno))))") }
    guard (st.st_mode & S_IFMT) == S_IFREG else { throw fail("not a regular file") }
    let fd = open(path, O_RDONLY)
    guard fd >= 0 else { throw fail("cannot open (\(String(cString: strerror(errno))))") }
    var ok = false
    defer { if !ok { close(fd) } }
    let size = UInt64(st.st_size)
    guard size >= 127, let h = try? PmTilesReader.readRange(fd, 0, 127) else { throw fail("shorter than a PMTiles header (127 bytes)") }
    guard Array(h[0..<7]) == Array("PMTiles".utf8) else { throw fail("not a PMTiles archive (wrong magic)") }
    guard h[7] == 3 else { throw fail("PMTiles spec version \(h[7]), only 3 is supported") }
    func u64(_ o: Int) -> UInt64 { (0..<8).reduce(0) { $0 | UInt64(h[o + $1]) << UInt64(8 * $1) } }
    func i32(_ o: Int) -> Int32 {
      Int32(bitPattern: UInt32(h[o]) | UInt32(h[o + 1]) << 8 | UInt32(h[o + 2]) << 16 | UInt32(h[o + 3]) << 24)
    }
    let metaOffset = u64(24)
    let metaLength = u64(32)
    let ic = Int(h[97])
    let tc = Int(h[98])
    guard h[99] == 1 else { throw fail("tile type \(h[99]) is not MVT (vector tiles)") }
    for (what, c) in [("internal", ic), ("tile", tc)] where !(0...4).contains(c) {
      throw fail("\(what) compression \(c) is not supported (none, gzip, brotli or zstd only)")
    }
    guard u64(8) + u64(16) <= size, metaOffset + metaLength <= size, u64(56) + u64(64) <= size else {
      throw fail("the header's sections run past the end of the file (truncated?)")
    }
    var json: [String: Any] = [
      "tilejson": "3.0.0",
      "minzoom": Int(h[100]),
      "maxzoom": Int(h[101]),
      "bounds": [Double(i32(102)) / 1e7, Double(i32(106)) / 1e7, Double(i32(110)) / 1e7, Double(i32(114)) / 1e7],
      "center": [Double(i32(119)) / 1e7, Double(i32(123)) / 1e7, Int(h[118])],
    ]
    var z: ZstdTiles?
    do {
      if metaLength > 0 {
        let raw = try PmTilesReader.readRange(fd, metaOffset, Int(metaLength))
        let obj = try JSONSerialization.jsonObject(with: Data(try PmTiles.decompress(raw, ic))) as? [String: Any]
        if let vl = obj?["vector_layers"] { json["vector_layers"] = vl }
        if tc == 4 {
          guard let b64 = obj?["zstd_dictionary"] as? String, let d = Data(base64Encoded: b64) else {
            throw TileServerError(message: "zstd tiles but no zstd_dictionary in the metadata")
          }
          z = try ZstdTiles(dictionary: [UInt8](d))
          if let id = (obj?["zstd_dictionary_id"] as? NSNumber)?.uint32Value, id != z!.dictId {
            throw TileServerError(message: "zstd_dictionary_id \(id) is not the dictionary's id \(z!.dictId)")
          }
        }
      } else if tc == 4 {
        throw TileServerError(message: "zstd tiles but no metadata (no dictionary)")
      }
    } catch {
      throw fail("unreadable metadata: \(error)")
    }
    self.path = path
    self.size = size
    self.mtime = Double(st.st_mtimespec.tv_sec) + Double(st.st_mtimespec.tv_nsec) / 1e9
    self.fd = fd
    self.minZoom = Int(h[100])
    self.maxZoom = Int(h[101])
    self.rootOffset = u64(8)
    self.rootLength = u64(16)
    self.leafOffset = u64(40)
    self.dataOffset = u64(56)
    self.internalCompression = ic
    self.tileCompression = tc
    self.tileJsonFull = json
    self.zstd = z
    ok = true  // from here deinit closes the fd
    do { _ = try directory(rootOffset, rootLength) } catch { throw fail("unreadable root directory: \(error)") }
    // T1445: a zstd archive proves its dictionary at open: the first tile must decode with it. A dictionary that is not
    // the one the tiles were made with is refused here, by name, never served as 500s or drawn empty.
    if tc == 4 {
      do { _ = try firstTile() } catch { throw fail("zstd dictionary check failed on the first tile: \(error)") }
    }
  }

  deinit { close(fd) }

  /// TileJSON 3.0.0 for this archive, its tiles at `tilesTemplate` (with {z}/{x}/{y}).
  func tileJson(tilesTemplate: String) throws -> Data {
    var j = tileJsonFull
    j["tiles"] = [tilesTemplate]
    return try JSONSerialization.data(withJSONObject: j, options: [.sortedKeys])
  }

  fileprivate static func readRange(_ fd: Int32, _ off: UInt64, _ len: Int) throws -> [UInt8] {
    var b = [UInt8](repeating: 0, count: len)
    var got = 0
    while got < len {
      let n = b.withUnsafeMutableBytes { Foundation.pread(fd, $0.baseAddress! + got, len - got, off_t(off) + off_t(got)) }
      if n < 0 && errno == EINTR { continue }
      guard n > 0 else { throw TileServerError(message: "read of \(len) bytes at \(off) failed or hit the end of the file") }
      got += n
    }
    return b
  }

  private func directory(_ off: UInt64, _ len: UInt64) throws -> PmDirectory {
    lock.lock()
    if let d = dirs[off] {
      if let i = dirOrder.firstIndex(of: off) { dirOrder.remove(at: i); dirOrder.append(off) }
      lock.unlock()
      return d
    }
    lock.unlock()
    guard off + len <= size else { throw TileServerError(message: "directory at \(off)+\(len) runs past the file") }
    let d = try PmTiles.parseDirectory(try PmTiles.decompress(try PmTilesReader.readRange(fd, off, Int(len)), internalCompression))
    lock.lock()
    dirs[off] = d
    dirOrder.append(off)
    while dirOrder.count > PmTilesReader.maxDirs { dirs[dirOrder.removeFirst()] = nil }
    lock.unlock()
    return d
  }

  /// Decodes the first tile of the archive (following the first entry of each directory); nil for an empty archive.
  private func firstTile() throws -> [UInt8]? {
    var off = rootOffset
    var len = rootLength
    for _ in 0...3 {
      let d = try directory(off, len)
      if d.tileId.isEmpty { return nil }
      if d.runLength[0] > 0 {
        guard dataOffset + d.offset[0] + d.length[0] <= size else { throw TileServerError(message: "tile data runs past the file") }
        return try PmTiles.decompress(try PmTilesReader.readRange(fd, dataOffset + d.offset[0], Int(d.length[0])), tileCompression, zstd: zstd)
      }
      off = leafOffset + d.offset[0]
      len = d.length[0]
    }
    throw TileServerError(message: "directories nested deeper than 3")
  }

  /// The tile's decompressed bytes, or nil when the archive has no such tile.
  func tile(_ z: Int, _ x: Int, _ y: Int) throws -> [UInt8]? {
    let id = try PmTiles.tileId(z, x, y)
    if z < minZoom || z > maxZoom { return nil }
    var off = rootOffset
    var len = rootLength
    for _ in 0...3 {
      let d = try directory(off, len)
      guard let i = d.find(id) else { return nil }
      if d.runLength[i] > 0 {
        guard dataOffset + d.offset[i] + d.length[i] <= size else { throw TileServerError(message: "tile data runs past the file") }
        return try PmTiles.decompress(try PmTilesReader.readRange(fd, dataOffset + d.offset[i], Int(d.length[i])), tileCompression, zstd: zstd)
      }
      off = leafOffset + d.offset[i]
      len = d.length[i]
    }
    throw TileServerError(message: "directories nested deeper than 3")
  }
}
