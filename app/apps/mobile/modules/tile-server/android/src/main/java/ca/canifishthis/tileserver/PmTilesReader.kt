package ca.canifishthis.tileserver

import java.io.ByteArrayInputStream
import java.io.File
import java.io.RandomAccessFile
import java.util.zip.GZIPInputStream
import org.json.JSONObject

// (T1155) A local PMTiles v3 archive, read by byte range. No Android imports (org.json aside, which the JVM test classpath
// also has): this file and MvtIds.kt compile under plain kotlinc on the Mac (tools/harness-kotlin), where they are
// checked against the JS reference. The Swift twin is ios/PmTilesReader.swift, line for line.

class TileServerException(message: String) : Exception(message)

class PmDirectory(val tileId: LongArray, val offset: LongArray, val length: LongArray, val runLength: LongArray) {
    /** the JS reference `findTile` */
    fun find(id: Long): Int {
        var m = 0
        var n = tileId.size - 1
        while (m <= n) {
            val k = (n + m) ushr 1
            if (id > tileId[k]) m = k + 1 else if (id < tileId[k]) n = k - 1 else return k
        }
        if (n >= 0 && (runLength[n] == 0L || id - tileId[n] < runLength[n])) return n
        return -1
    }
}

object PmTiles {
    /** The Hilbert tile id over all zooms: the JS reference `zxyToTileId`, line for line. */
    fun tileId(z: Int, x: Int, y: Int): Long {
        if (z < 0 || z > 26) throw TileServerException("zoom $z is outside 0..26")
        if (x < 0 || y < 0 || x >= (1 shl z) || y >= (1 shl z)) throw TileServerException("tile x/y outside zoom $z")
        if (z == 0) return 0
        var acc = ((1L shl z) * (1L shl z) - 1) / 3
        var a = z - 1
        var tx = x.toLong()
        var ty = y.toLong()
        var s = 1L shl a
        while (s > 0) {
            val rx = tx and s
            val ry = ty and s
            acc += ((3 * rx) xor ry) * (1L shl a)
            if (ry == 0L) {
                if (rx != 0L) {
                    val t = s - 1 - ty
                    ty = s - 1 - tx
                    tx = t
                } else {
                    val t = ty
                    ty = tx
                    tx = t
                }
            }
            a--
            s = s shr 1
        }
        return acc
    }

    private class Varints(val b: ByteArray) {
        var pos = 0
        fun next(): Long {
            var r = 0L
            var shift = 0
            while (true) {
                if (pos >= b.size) throw TileServerException("truncated directory")
                val c = b[pos++].toInt() and 0xff
                r = r or ((c and 0x7f).toLong() shl shift)
                if (c < 0x80) return r
                shift += 7
                if (shift > 63) throw TileServerException("varint longer than 10 bytes")
            }
        }
    }

    fun parseDirectory(b: ByteArray): PmDirectory {
        val c = Varints(b)
        val n = c.next()
        if (n < 0 || n > b.size) throw TileServerException("directory claims $n entries in ${b.size} bytes")
        val count = n.toInt()
        val tileId = LongArray(count)
        val offset = LongArray(count)
        val length = LongArray(count)
        val runLength = LongArray(count)
        var last = 0L
        for (i in 0 until count) { last += c.next(); tileId[i] = last }
        for (i in 0 until count) runLength[i] = c.next()
        for (i in 0 until count) length[i] = c.next()
        for (i in 0 until count) {
            val v = c.next()
            offset[i] = if (v == 0L && i > 0) offset[i - 1] + length[i - 1] else v - 1
        }
        return PmDirectory(tileId, offset, length, runLength)
    }

    fun decompress(b: ByteArray, kind: Int, zstd: ZstdTiles? = null): ByteArray = when (kind) {
        0, 1 -> b
        2 -> try {
            GZIPInputStream(ByteArrayInputStream(b)).use { it.readBytes() }
        } catch (e: java.io.IOException) {
            throw TileServerException("not valid gzip data (${e.message})")
        }
        // T1445: brotli (PMTiles compression 3): the 96 KB `org.brotli:dec` decoder, pure Java
        3 -> try {
            org.brotli.dec.BrotliInputStream(ByteArrayInputStream(b)).use { it.readBytes() }
        } catch (e: java.io.IOException) {
            throw TileServerException("not valid brotli data (${e.message})")
        }
        // T1445: zstd with the archive's dictionary (PMTiles compression 4), zstd-jni
        4 -> (zstd ?: throw TileServerException("zstd tile without a dictionary")).decode(b)
        else -> throw TileServerException("compression $kind is not supported")
    }

    /**
     * Standard base64 (RFC 4648), strict: any other character is an error. Our own, because `java.util.Base64` needs
     * API 26 and the app's minSdk is 24, and `android.util.Base64` would keep this file out of the Mac harness.
     */
    fun base64(s: String): ByteArray {
        val t = s.trimEnd('=')
        if (s.length - t.length > 2) throw TileServerException("base64 has more than 2 padding characters")
        var acc = 0
        var bits = 0
        val out = java.io.ByteArrayOutputStream(t.length * 3 / 4)
        for (ch in t) {
            val v = when (ch) {
                in 'A'..'Z' -> ch - 'A'
                in 'a'..'z' -> ch - 'a' + 26
                in '0'..'9' -> ch - '0' + 52
                '+' -> 62
                '/' -> 63
                else -> throw TileServerException("base64 has the character '$ch'")
            }
            acc = (acc shl 6) or v
            bits += 6
            if (bits >= 8) { bits -= 8; out.write((acc shr bits) and 0xff) }
        }
        if (t.length % 4 == 1) throw TileServerException("base64 has a partial group of one character")
        return out.toByteArray()
    }
}

/**
 * (T1445) The archive's zstd dictionary, loaded once (a DDict), plus one decompression context per thread (a
 * context is not thread-safe; the server's pool is 4 threads). Built from the archive metadata's `zstd_dictionary`.
 * zstd itself refuses a frame made with another dictionary (its frame header carries the dictionary id).
 */
class ZstdTiles(dictBytes: ByteArray) {
    private val dict = try { com.github.luben.zstd.ZstdDictDecompress(dictBytes) } catch (e: Exception) {
        throw TileServerException("zstd dictionary unreadable (${e.message})")
    }
    val dictId: Long = com.github.luben.zstd.Zstd.getDictIdFromDict(dictBytes)
    // every context made, so `close` can free them: a ThreadLocal alone would leave them to the garbage collector
    private val made = java.util.concurrent.ConcurrentLinkedQueue<com.github.luben.zstd.ZstdDecompressCtx>()
    private val ctx = ThreadLocal.withInitial {
        val c = com.github.luben.zstd.ZstdDecompressCtx()
        c.loadDict(dict)
        made.add(c)
        c
    }
    // a decode holds the read side, `close` the write side: no context is freed under a decode
    private val gate = java.util.concurrent.locks.ReentrantReadWriteLock()
    private var closed = false

    fun decode(b: ByteArray): ByteArray {
        if (b.isEmpty()) return b
        val n = com.github.luben.zstd.Zstd.getFrameContentSize(b)
        if (n < 0 || n > (1 shl 28)) throw TileServerException("zstd tile has no usable content size ($n)")
        gate.readLock().lock()
        try {
            if (closed) throw TileServerException("zstd decoder used after its archive was closed")
            return ctx.get().decompress(b, n.toInt())
        } catch (e: RuntimeException) {  // ZstdException and the native layer's RuntimeException
            throw TileServerException("not valid zstd data for this archive's dictionary (${e.message})")
        } finally { gate.readLock().unlock() }
    }

    /** Frees the native contexts and the dictionary (the archive was swapped out, or the server stopped). Idempotent. */
    fun close() {
        gate.writeLock().lock()
        try {
            if (closed) return
            closed = true
            while (true) { (made.poll() ?: break).close() }
            dict.close()
        } finally { gate.writeLock().unlock() }
    }
}

class PmTilesReader(val path: String) {
    private val file: RandomAccessFile
    val size: Long
    val mtime: Long
    val minZoom: Int
    val maxZoom: Int
    private val rootOffset: Long
    private val rootLength: Long
    private val leafOffset: Long
    private val dataOffset: Long
    private val internalCompression: Int
    private val tileCompression: Int
    private val tileJsonBase: JSONObject
    private val zstd: ZstdTiles?
    private val dirs = object : LinkedHashMap<Long, PmDirectory>(64, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<Long, PmDirectory>?) = size > MAX_DIRS
    }

    /** Opens and validates `path`; throws a message naming the path and the reason. */
    init {
        fun fail(why: String) = TileServerException("$path: $why")
        val f = File(path)
        if (!f.exists()) throw fail("cannot open (no such file)")
        if (!f.isFile) throw fail("not a regular file")
        val raf = try { RandomAccessFile(f, "r") } catch (e: Exception) { throw fail("cannot open (${e.message})") }
        var ok = false
        try {
            size = raf.length()
            mtime = f.lastModified()
            file = raf
            if (size < 127) throw fail("shorter than a PMTiles header (127 bytes)")
            val h = readRange(0, 127)
            if (String(h, 0, 7, Charsets.ISO_8859_1) != "PMTiles") throw fail("not a PMTiles archive (wrong magic)")
            if (h[7].toInt() != 3) throw fail("PMTiles spec version ${h[7]}, only 3 is supported")
            if (h[99].toInt() != 1) throw fail("tile type ${h[99]} is not MVT (vector tiles)")
            internalCompression = h[97].toInt() and 0xff
            tileCompression = h[98].toInt() and 0xff
            for ((what, c) in listOf("internal" to internalCompression, "tile" to tileCompression)) {
                if (c !in 0..4) throw fail("$what compression $c is not supported (none, gzip, brotli or zstd only)")
            }
            rootOffset = le64(h, 8)
            rootLength = le64(h, 16)
            val metaOffset = le64(h, 24)
            val metaLength = le64(h, 32)
            leafOffset = le64(h, 40)
            dataOffset = le64(h, 56)
            if (rootOffset + rootLength > size || metaOffset + metaLength > size || dataOffset + le64(h, 64) > size) {
                throw fail("the header's sections run past the end of the file (truncated?)")
            }
            minZoom = h[100].toInt() and 0xff
            maxZoom = h[101].toInt() and 0xff
            val json = JSONObject()
            json.put("tilejson", "3.0.0")
            json.put("minzoom", minZoom)
            json.put("maxzoom", maxZoom)
            json.put("bounds", org.json.JSONArray(listOf(i32(h, 102) / 1e7, i32(h, 106) / 1e7, i32(h, 110) / 1e7, i32(h, 114) / 1e7)))
            json.put("center", org.json.JSONArray(listOf(i32(h, 119) / 1e7, i32(h, 123) / 1e7, h[118].toInt() and 0xff)))
            var z: ZstdTiles? = null
            try {
                if (metaLength > 0) {
                    val meta = JSONObject(String(PmTiles.decompress(readRange(metaOffset, metaLength.toInt()), internalCompression), Charsets.UTF_8))
                    if (meta.has("vector_layers")) json.put("vector_layers", meta.get("vector_layers"))
                    if (tileCompression == 4) {
                        if (!meta.has("zstd_dictionary")) throw TileServerException("zstd tiles but no zstd_dictionary in the metadata")
                        z = ZstdTiles(PmTiles.base64(meta.getString("zstd_dictionary")))
                        if (meta.has("zstd_dictionary_id") && meta.getLong("zstd_dictionary_id") != z.dictId) {
                            throw TileServerException("zstd_dictionary_id ${meta.getLong("zstd_dictionary_id")} is not the dictionary's id ${z.dictId}")
                        }
                    }
                } else if (tileCompression == 4) throw TileServerException("zstd tiles but no metadata (no dictionary)")
            } catch (e: Exception) {
                throw fail("unreadable metadata: ${e.message}")
            }
            zstd = z
            tileJsonBase = json
            try { directory(rootOffset, rootLength) } catch (e: Exception) { throw fail("unreadable root directory: ${e.message}") }
            // T1445: a zstd archive proves its dictionary at open: the first tile must decode with it. A dictionary that is
            // not the one the tiles were made with is refused here, by name, never served as 500s or drawn empty.
            if (tileCompression == 4) {
                try { firstTile() } catch (e: Exception) { throw fail("zstd dictionary check failed on the first tile: ${e.message}") }
            }
            ok = true
        } finally {
            if (!ok) raf.close()
        }
    }

    fun close() { try { zstd?.close() } finally { file.close() } }

    /** TileJSON 3.0.0 for this archive, its tiles at `tilesTemplate` (with {z}/{x}/{y}). */
    fun tileJson(tilesTemplate: String): ByteArray {
        val j = JSONObject(tileJsonBase.toString())
        j.put("tiles", org.json.JSONArray(listOf(tilesTemplate)))
        return j.toString().toByteArray(Charsets.UTF_8)
    }

    private fun readRange(offset: Long, length: Int): ByteArray {
        val b = ByteArray(length)
        synchronized(file) {
            file.seek(offset)
            try { file.readFully(b) } catch (e: java.io.EOFException) {
                throw TileServerException("read of $length bytes at $offset hit the end of the file")
            }
        }
        return b
    }

    private fun directory(off: Long, len: Long): PmDirectory {
        synchronized(dirs) { dirs[off]?.let { return it } }
        if (off + len > size) throw TileServerException("directory at $off+$len runs past the file")
        val d = PmTiles.parseDirectory(PmTiles.decompress(readRange(off, len.toInt()), internalCompression))
        synchronized(dirs) { dirs[off] = d }
        return d
    }

    /** Decodes the first tile of the archive (following the first entry of each directory); null for an empty archive. */
    private fun firstTile(): ByteArray? {
        var off = rootOffset
        var len = rootLength
        for (depth in 0..3) {
            val d = directory(off, len)
            if (d.tileId.isEmpty()) return null
            if (d.runLength[0] > 0) {
                if (dataOffset + d.offset[0] + d.length[0] > size) throw TileServerException("tile data runs past the file")
                return PmTiles.decompress(readRange(dataOffset + d.offset[0], d.length[0].toInt()), tileCompression, zstd)
            }
            off = leafOffset + d.offset[0]
            len = d.length[0]
        }
        throw TileServerException("directories nested deeper than 3")
    }

    /** The tile's decompressed bytes, or null when the archive has no such tile. */
    fun tile(z: Int, x: Int, y: Int): ByteArray? {
        val id = PmTiles.tileId(z, x, y)
        if (z < minZoom || z > maxZoom) return null
        var off = rootOffset
        var len = rootLength
        for (depth in 0..3) {
            val d = directory(off, len)
            val i = d.find(id)
            if (i < 0) return null
            if (d.runLength[i] > 0) {
                if (dataOffset + d.offset[i] + d.length[i] > size) throw TileServerException("tile data runs past the file")
                return PmTiles.decompress(readRange(dataOffset + d.offset[i], d.length[i].toInt()), tileCompression, zstd)
            }
            off = leafOffset + d.offset[i]
            len = d.length[i]
        }
        throw TileServerException("directories nested deeper than 3")
    }

    private companion object {
        const val MAX_DIRS = 64
        fun le64(b: ByteArray, o: Int): Long {
            var r = 0L
            for (i in 7 downTo 0) r = (r shl 8) or (b[o + i].toLong() and 0xff)
            return r
        }
        fun i32(b: ByteArray, o: Int): Int =
            (b[o].toInt() and 0xff) or ((b[o + 1].toInt() and 0xff) shl 8) or ((b[o + 2].toInt() and 0xff) shl 16) or ((b[o + 3].toInt() and 0xff) shl 24)
    }
}
