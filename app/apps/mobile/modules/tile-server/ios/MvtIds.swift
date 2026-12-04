import Foundation

// (T1155) The feature ids of a decoded MVT tile (protobuf Tile{layers=3} > Layer{name=1, features=2} > Feature{id=1}).
// Geometry and tags are skipped unread. No ExpoModulesCore: compiles under plain `swiftc` (tools/harness-swift).

struct MvtIdResult {
  /// layer name -> the ids of its features (a feature without an id is skipped); a layer with none is absent
  var layers: [String: [Int]] = [:]
  /// ids above 2^53, which JS cannot hold exactly: left out and counted, never truncated
  var tooBig = 0
}

enum MvtIds {
  static let maxSafe: UInt64 = 1 << 53

  private struct Cursor {
    let b: [UInt8]
    var pos: Int
    let end: Int

    mutating func varint() throws -> UInt64 {
      var r: UInt64 = 0
      var shift: UInt64 = 0
      while true {
        guard pos < end else { throw TileServerError(message: "truncated varint in tile") }
        let v = b[pos]
        pos += 1
        r |= UInt64(v & 0x7f) << shift
        if v < 0x80 { return r }
        shift += 7
        if shift > 63 { throw TileServerError(message: "varint longer than 10 bytes in tile") }
      }
    }

    mutating func length() throws -> Int {
      let n = try varint()
      guard n <= UInt64(end - pos) else { throw TileServerError(message: "field runs past the end of the tile") }
      return Int(n)
    }

    mutating func skip(_ wire: Int) throws {
      switch wire {
      case 0: _ = try varint()
      case 1: try advance(8)
      case 2: try advance(try length())
      case 5: try advance(4)
      default: throw TileServerError(message: "unknown protobuf wire type \(wire)")
      }
    }

    mutating func advance(_ n: Int) throws {
      guard n <= end - pos else { throw TileServerError(message: "field runs past the end of the tile") }
      pos += n
    }
  }

  /// `layers` nil = every layer
  static func read(_ b: [UInt8], layers: Set<String>?) throws -> MvtIdResult {
    var out = MvtIdResult()
    var t = Cursor(b: b, pos: 0, end: b.count)
    while t.pos < t.end {
      let key = Int(try t.varint())
      if key >> 3 != 3 || key & 7 != 2 { try t.skip(key & 7); continue }
      let len = try t.length()
      var l = Cursor(b: b, pos: t.pos, end: t.pos + len)
      t.pos += len
      var name: String?
      var ids: [Int] = []
      while l.pos < l.end {
        let k = Int(try l.varint())
        if k >> 3 == 1 && k & 7 == 2 {
          let sl = try l.length()
          name = String(decoding: b[l.pos..<l.pos + sl], as: UTF8.self)
          l.pos += sl
        } else if k >> 3 == 2 && k & 7 == 2 {
          let fl = try l.length()
          var f = Cursor(b: b, pos: l.pos, end: l.pos + fl)
          l.pos += fl
          while f.pos < f.end {
            let fk = Int(try f.varint())
            if fk >> 3 == 1 && fk & 7 == 0 {
              let id = try f.varint()
              if id > maxSafe { out.tooBig += 1 } else { ids.append(Int(id)) }
              break
            }
            try f.skip(fk & 7)
          }
        } else {
          try l.skip(k & 7)
        }
      }
      if let n = name, !ids.isEmpty, layers?.contains(n) ?? true { out.layers[n, default: []] += ids }
    }
    return out
  }
}
