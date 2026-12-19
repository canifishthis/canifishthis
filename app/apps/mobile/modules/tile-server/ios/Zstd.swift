import Foundation

// (T1445 spike) PMTiles compression 4: zstd with the archive's trained dictionary. zstd's own C decoder is vendored under
// zstd/ (common + decompress only, no compressor, no threading, ZSTD_DISABLE_ASM). Like PmTilesReader.swift this file
// compiles under plain `swiftc` on the Mac (tools/build-harnesses.sh passes -import-objc-header zstd/TileServerZstd.h).

/// The archive's dictionary, loaded once as a DDict, and a small pool of decompression contexts (a context is not
/// thread-safe; the server's pool is 4 threads, so at most 4 are ever made).
final class ZstdTiles {
  private let ddict: OpaquePointer
  let dictId: UInt32
  private var free: [OpaquePointer] = []
  private let lock = NSLock()
  private static let unknown = UInt64.max      // ZSTD_CONTENTSIZE_UNKNOWN
  private static let error = UInt64.max - 1    // ZSTD_CONTENTSIZE_ERROR

  init(dictionary: [UInt8]) throws {
    guard let d = dictionary.withUnsafeBytes({ ZSTD_createDDict($0.baseAddress, dictionary.count) }) else {
      throw TileServerError(message: "zstd dictionary unreadable")
    }
    ddict = d
    dictId = ZSTD_getDictID_fromDDict(d)
  }

  deinit {
    ZSTD_freeDDict(ddict)
    for c in free { ZSTD_freeDCtx(c) }
  }

  func decode(_ b: [UInt8]) throws -> [UInt8] {
    if b.isEmpty { return [] }
    let n = b.withUnsafeBytes { ZSTD_getFrameContentSize($0.baseAddress, b.count) }
    guard n != ZstdTiles.unknown, n != ZstdTiles.error, n <= 1 << 28 else {
      throw TileServerError(message: "zstd tile has no usable content size")
    }
    if n == 0 { return [] }
    lock.lock()
    let ctx = free.popLast()
    lock.unlock()
    guard let c = ctx ?? ZSTD_createDCtx() else { throw TileServerError(message: "zstd context allocation failed") }
    defer { lock.lock(); free.append(c); lock.unlock() }
    var out = [UInt8](repeating: 0, count: Int(n))
    let got = b.withUnsafeBytes { src in
      out.withUnsafeMutableBytes { dst in
        ZSTD_decompress_usingDDict(c, dst.baseAddress, Int(n), src.baseAddress, b.count, ddict)
      }
    }
    // zstd refuses a frame made with another dictionary (the frame header carries its id): never decoded wrongly
    guard ZSTD_isError(got) == 0, got == Int(n) else {
      throw TileServerError(message: "not valid zstd data for this archive's dictionary (\(String(cString: ZSTD_getErrorName(got))))")
    }
    return out
  }
}
