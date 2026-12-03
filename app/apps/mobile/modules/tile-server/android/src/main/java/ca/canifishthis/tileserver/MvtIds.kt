package ca.canifishthis.tileserver

// (T1155) The feature ids of a decoded MVT tile (protobuf Tile{layers=3} > Layer{name=1, features=2} > Feature{id=1}).
// Geometry and tags are skipped unread. No Android imports. The Swift twin is ios/MvtIds.swift.

class MvtIdResult(
    /** layer name -> the ids of its features (a feature without an id is skipped); a layer with none is absent */
    val layers: Map<String, LongArray>,
    /** ids above 2^53, which JS cannot hold exactly: left out and counted, never truncated */
    val tooBig: Int,
)

object MvtIds {
    const val MAX_SAFE = 1L shl 53

    private class Cursor(val b: ByteArray, var pos: Int, val end: Int) {
        fun varint(): Long {
            var r = 0L
            var shift = 0
            while (true) {
                if (pos >= end) throw TileServerException("truncated varint in tile")
                val v = b[pos++].toInt() and 0xff
                r = r or ((v and 0x7f).toLong() shl shift)
                if (v < 0x80) return r
                shift += 7
                if (shift > 63) throw TileServerException("varint longer than 10 bytes in tile")
            }
        }

        fun length(): Int {
            val n = varint()
            if (n < 0 || n > end - pos) throw TileServerException("field runs past the end of the tile")
            return n.toInt()
        }

        fun advance(n: Int) {
            if (n > end - pos) throw TileServerException("field runs past the end of the tile")
            pos += n
        }

        fun skip(wire: Int) {
            when (wire) {
                0 -> varint()
                1 -> advance(8)
                2 -> advance(length())   // the length first: `pos += varint()` reads pos before the varint moves it
                5 -> advance(4)
                else -> throw TileServerException("unknown protobuf wire type $wire")
            }
        }
    }

    /** `layers` null = every layer */
    fun read(b: ByteArray, layers: Set<String>?): MvtIdResult {
        val out = LinkedHashMap<String, LongArray>()
        var tooBig = 0
        val t = Cursor(b, 0, b.size)
        while (t.pos < t.end) {
            val key = t.varint().toInt()
            if (key ushr 3 != 3 || key and 7 != 2) { t.skip(key and 7); continue }
            val len = t.length()
            val l = Cursor(b, t.pos, t.pos + len)
            t.pos += len
            var name: String? = null
            var ids = LongArray(64)
            var n = 0
            while (l.pos < l.end) {
                val k = l.varint().toInt()
                if (k ushr 3 == 1 && k and 7 == 2) {
                    val sl = l.length()
                    name = String(b, l.pos, sl, Charsets.UTF_8)
                    l.pos += sl
                } else if (k ushr 3 == 2 && k and 7 == 2) {
                    val fl = l.length()
                    val f = Cursor(b, l.pos, l.pos + fl)
                    l.pos += fl
                    while (f.pos < f.end) {
                        val fk = f.varint().toInt()
                        if (fk ushr 3 == 1 && fk and 7 == 0) {
                            val id = f.varint()
                            // an unsigned value at or above 2^63 reads negative here; it is above 2^53 all the same
                            if (id < 0 || id > MAX_SAFE) tooBig++ else {
                                if (n == ids.size) ids = ids.copyOf(n * 2)
                                ids[n++] = id
                            }
                            break
                        }
                        f.skip(fk and 7)
                    }
                } else {
                    l.skip(k and 7)
                }
            }
            if (name != null && n > 0 && (layers == null || name in layers)) {
                val old = out[name]
                out[name] = if (old == null) ids.copyOf(n) else old + ids.copyOf(n)
            }
        }
        return MvtIdResult(out, tooBig)
    }
}
