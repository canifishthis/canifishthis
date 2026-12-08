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

    fun decompress(b: ByteArray, kind: Int): ByteArray = when (kind) {
        0, 1 -> b
        2 -> try {
            GZIPInputStream(ByteArrayInputStream(b)).use { it.readBytes() }
        } catch (e: java.io.IOException) {
            throw TileServerException("not valid gzip data (${e.message})")
        }
        else -> throw TileServerException("compression $kind is not supported")
    }
}

/** (T1443) The PMTiles tile types served: type -> (url extension, Content-Type). */
val TILE_TYPES: Map<Int, Pair<String, String>> = mapOf(
    1 to ("mvt" to "application/x-protobuf"), 2 to ("png" to "image/png"), 4 to ("webp" to "image/webp"))

class PmTilesReader(val path: String) {
    private val file: RandomAccessFile
    val size: Long
    val mtime: Long
    val minZoom: Int
    val maxZoom: Int
    /** (T1443) the header's tile type: 1 vector (MVT), 2 PNG, 4 WebP. An image archive (the forest picture) is served
     *  as its image; only a vector archive's tiles carry feature ids. */
    val tileType: Int
    private val rootOffset: Long
    private val rootLength: Long
    private val leafOffset: Long
    private val dataOffset: Long
    private val internalCompression: Int
    private val tileCompression: Int
    private val tileJsonBase: JSONObject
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
            tileType = h[99].toInt()
            if (tileType !in TILE_TYPES) throw fail("tile type ${h[99]} is not MVT, PNG or WebP")
            internalCompression = h[97].toInt() and 0xff
            tileCompression = h[98].toInt() and 0xff
            for ((what, c) in listOf("internal" to internalCompression, "tile" to tileCompression)) {
                if (c !in 0..2) throw fail("$what compression $c is not supported (none or gzip only)")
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
            try {
                if (metaLength > 0) {
                    val meta = JSONObject(String(PmTiles.decompress(readRange(metaOffset, metaLength.toInt()), internalCompression), Charsets.UTF_8))
                    if (meta.has("vector_layers")) json.put("vector_layers", meta.get("vector_layers"))
                }
            } catch (e: Exception) {
                throw fail("unreadable metadata: ${e.message}")
            }
            tileJsonBase = json
            try { directory(rootOffset, rootLength) } catch (e: Exception) { throw fail("unreadable root directory: ${e.message}") }
            ok = true
        } finally {
            if (!ok) raf.close()
        }
    }

    fun close() = file.close()

    /** (T1443) A vector archive: its tiles carry the feature ids the colouring reads (`watch`). */
    val isVector: Boolean get() = tileType == 1
    /** (T1443) The tile url's extension: `mvt`, `png` or `webp`. */
    val ext: String get() = TILE_TYPES.getValue(tileType).first
    /** (T1443) The Content-Type a tile is served with. */
    val contentType: String get() = TILE_TYPES.getValue(tileType).second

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
                return PmTiles.decompress(readRange(dataOffset + d.offset[i], d.length[i].toInt()), tileCompression)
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
