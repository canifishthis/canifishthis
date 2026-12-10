package ca.canifishthis.tileserver

import java.io.File
import java.io.IOException
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.net.URI
import java.security.SecureRandom
import java.util.concurrent.Executors

// (T1155) The loopback HTTP server: GET /<secret>/<tag>.json (TileJSON) and /<secret>/<tag>/{z}/{x}/{y}.mvt (the tile,
// decompressed), for the Mapbox SDK that cannot read PMTiles. Plain java.net, no Android imports, so it also runs on the
// Mac JVM (tools/harness-kotlin). One request per connection (Connection: close); a pool of 4. The Swift twin is
// ios/TileHttpServer.swift.

/** (T1155) tiles kept per archive for a watch's replay: a phone screen is ~30, a pan's worth a few hundred */
private const val REPLAY_MAX = 2048

class TileServer(
    private val log: (String) -> Unit,
    /** (tag, z, x, y, ids per watched layer) for each served tile of a watched archive */
    private val onTile: (Int, Int, Int, Int, Map<String, LongArray>) -> Unit,
) {
    class Stats(val requests: Long, val bytes: Long, val servedMs: Double, val errors: Long) {
        override fun toString() = "Stats(requests: $requests, bytes: $bytes, servedMs: $servedMs, errors: $errors)"
    }

    private val secret = ByteArray(16).also { SecureRandom().nextBytes(it) }.joinToString("") { "%02x".format(it) }
    private val lock = Any()
    private var server: ServerSocket? = null
    private var port = 0
    private var generation = 0
    private val archives = HashMap<Int, PmTilesReader>()
    private val tags = HashMap<String, Int>()
    private val watched = HashMap<Int, Set<String>>()
    /** (T1155) each archive's tiles served so far, newest last (at most REPLAY_MAX): `watch` reports them again */
    private val served = HashMap<Int, LinkedHashSet<Long>>()
    private var requests = 0L
    private var bytes = 0L
    private var servedMs = 0.0
    private var errors = 0L
    private val pool = Executors.newFixedThreadPool(4) { r -> Thread(r, "tile-server").also { it.isDaemon = true } }

    fun start() = synchronized(lock) { bindLocked() }

    /** bind 127.0.0.1 on `port` (0 = the OS picks, the first time; the same port after) and start accepting */
    private fun bindLocked() {
        val s = ServerSocket()
        try {
            s.reuseAddress = true
            s.bind(InetSocketAddress(InetAddress.getByName("127.0.0.1"), port), 64)
        } catch (e: IOException) {
            s.close()
            throw TileServerException("tile server: cannot listen on 127.0.0.1:$port (${e.message})")
        }
        port = s.localPort
        server = s
        generation++
        val gen = generation
        Thread({ acceptLoop(s, gen) }, "tile-server-accept").also { it.isDaemon = true }.start()
    }

    private fun acceptLoop(s: ServerSocket, gen: Int) {
        while (true) {
            val c = try { s.accept() } catch (e: IOException) {
                val current = synchronized(lock) { gen == generation }
                if (current) {
                    log("tile server: accept failed (${e.message}); rebinding 127.0.0.1:$port")
                    rebind(gen)
                }
                return
            }
            try { pool.execute { handle(c) } } catch (e: Exception) { c.close() }
        }
    }

    /** the socket died: bind the SAME port again, retrying a while */
    private fun rebind(gen: Int) {
        for (attempt in 1..20) {
            synchronized(lock) {
                if (gen != generation) return
                try { server?.close() } catch (_: IOException) {}
                try {
                    bindLocked()
                    log("tile server: listening again on 127.0.0.1:$port (attempt $attempt)")
                    return
                } catch (e: TileServerException) {
                    log(e.message ?: "tile server: rebind failed")
                }
            }
            Thread.sleep(500)
        }
        log("tile server: gave up rebinding 127.0.0.1:$port")
        synchronized(lock) { errors++ }
    }

    /** Call when nothing is known about the socket (app resumed): if nothing answers on our port, bind it again. */
    fun revive() {
        val (p, gen) = synchronized(lock) { port to generation }
        if (p == 0) return
        try {
            Socket().use { it.connect(InetSocketAddress(InetAddress.getByName("127.0.0.1"), p), 1000) }
        } catch (e: IOException) {
            log("tile server: nothing answers on 127.0.0.1:$p; rebinding")
            rebind(gen)
        }
    }

    /** for the Mac harness: close the listening socket from outside */
    fun simulateListenerDeath() = synchronized(lock) { server?.close() ?: Unit }

    /** Registers (or re-registers, when the file changed) the archive at `rawPath`; the TileJSON url and the tag. */
    fun register(rawPath: String): Pair<String, Int> {
        val path = if (rawPath.startsWith("file://")) (runCatching { URI(rawPath).path }.getOrNull() ?: rawPath.substring(7)) else rawPath
        val (known, listening) = synchronized(lock) { (tags[path]?.let { it to archives[it] }) to (port != 0) }
        if (!listening) throw TileServerException("tile server is not started")
        val f = File(path)
        if (known?.second != null && known.second!!.size == f.length() && known.second!!.mtime == f.lastModified()) {
            return jsonUrl(known.first) to known.first
        }
        val reader = PmTilesReader(path)
        synchronized(lock) {
            val tag = tags[path] ?: ((archives.keys.maxOrNull() ?: 0) + 1)
            tags[path] = tag
            archives.put(tag, reader)?.close()
            served.remove(tag)   // another file: what was served of the old one is not its tiles
            return jsonUrl(tag) to tag
        }
    }

    private fun jsonUrl(tag: Int) = "http://127.0.0.1:$port/$secret/$tag.json"

    /**
     * (T1155, the 2026-12-03 emulator run) From now on report every served tile of `tag`, AND report again, off the
     * caller's thread, every tile of it served before: the map asks for the tiles in view as soon as its style loads,
     * before the colouring's watch, and keeps them, never asking again (seen: 8 requests before the watch, then no
     * event). The colouring's contract (as MapLibre's binding had it before T1433): a watch sends every tile's ids again.
     */
    fun watch(tag: Int, layers: List<String>) {
        val (r, set, keys) = synchronized(lock) {
            val r = archives[tag] ?: throw TileServerException("watch: no archive has tag $tag")
            val set = layers.toSet()
            watched[tag] = set
            Triple(r, set, served[tag]?.toList() ?: emptyList())
        }
        if (keys.isEmpty()) return
        pool.execute {
            for (k in keys) {
                val z = (k ushr 52).toInt(); val x = ((k ushr 26) and 0x3FFFFFF).toInt(); val y = (k and 0x3FFFFFF).toInt()
                try {
                    val tile = r.tile(z, x, y) ?: continue
                    report(tag, r, z, x, y, tile, set)
                } catch (e: Exception) {
                    synchronized(lock) { errors++ }
                    log("tile server: ${r.path} $z/$x/$y: replay failed (${e.message})")
                }
            }
        }
    }

    private fun remember(tag: Int, z: Int, x: Int, y: Int) = synchronized(lock) {
        val s = served.getOrPut(tag) { LinkedHashSet() }
        val k = (z.toLong() shl 52) or (x.toLong() shl 26) or y.toLong()
        s.remove(k); s.add(k)
        if (s.size > REPLAY_MAX) s.iterator().let { it.next(); it.remove() }
    }

    /** One served tile's ids to the watcher (`onTile`); an unreadable tile or an id above 2^53 is counted and logged. */
    private fun report(tag: Int, r: PmTilesReader, z: Int, x: Int, y: Int, tile: ByteArray, layers: Set<String>) {
        try {
            val ids = MvtIds.read(tile, layers)
            if (ids.tooBig > 0) {
                synchronized(lock) { errors++ }
                log("tile server: ${r.path} $z/$x/$y: ${ids.tooBig} feature id(s) above 2^53 left out")
            }
            onTile(tag, z, x, y, ids.layers)
        } catch (e: Exception) {
            synchronized(lock) { errors++ }
            log("tile server: ${r.path} $z/$x/$y: ids unreadable (${e.message}); tile still served")
        }
    }

    fun stats() = synchronized(lock) { Stats(requests, bytes, servedMs, errors) }

    private class Reply(val status: Int, val type: String, val body: ByteArray)

    private fun handle(c: Socket) {
        c.use {
            c.soTimeout = 5000
            val head = try { readHead(c) } catch (e: IOException) { return } ?: return
            val t0 = System.nanoTime()
            val line = head.lineSequence().first().split(" ").filter { it.isNotEmpty() }
            val r = if (line.size >= 2) respond(line[0], line[1]) else Reply(400, "text/plain", ByteArray(0))
            val sb = StringBuilder("HTTP/1.1 ${r.status} ${reason(r.status)}\r\nConnection: close\r\nCache-Control: no-store\r\n")
            if (r.status == 405) sb.append("Allow: GET\r\n")
            if (r.status != 204) sb.append("Content-Type: ${r.type}\r\nContent-Length: ${r.body.size}\r\n")
            sb.append("\r\n")
            var sent = true
            try {
                val o = c.getOutputStream()
                o.write(sb.toString().toByteArray(Charsets.ISO_8859_1))
                o.write(r.body)
                o.flush()
            } catch (e: IOException) { sent = false }
            val ms = (System.nanoTime() - t0) / 1e6
            synchronized(lock) {
                requests++
                bytes += r.body.size
                servedMs += ms
                if (!sent) errors++
            }
        }
    }

    /** the request head up to the blank line, or null for a probe / dead client */
    private fun readHead(c: Socket): String? {
        val buf = ByteArray(8192)
        var n = 0
        val i = c.getInputStream()
        while (n < buf.size) {
            val r = i.read(buf, n, buf.size - n)
            if (r <= 0) return null
            n += r
            for (k in 0..n - 4) {
                if (buf[k] == 13.toByte() && buf[k + 1] == 10.toByte() && buf[k + 2] == 13.toByte() && buf[k + 3] == 10.toByte()) {
                    return String(buf, 0, n, Charsets.ISO_8859_1)
                }
            }
        }
        return String(buf, 0, n, Charsets.ISO_8859_1)
    }

    private fun reason(s: Int) = when (s) {
        200 -> "OK"; 204 -> "No Content"; 400 -> "Bad Request"; 404 -> "Not Found"; 405 -> "Method Not Allowed"
        else -> "Internal Server Error"
    }

    private fun notFound() = Reply(404, "text/plain", ByteArray(0))

    private fun fail(msg: String): Reply {
        synchronized(lock) { errors++ }
        log("tile server: $msg")
        return Reply(500, "text/plain", msg.toByteArray())
    }

    private fun reader(tag: Int) = synchronized(lock) { archives[tag] }

    private fun respond(method: String, target: String): Reply {
        if (method != "GET") return Reply(405, "text/plain", ByteArray(0))
        val parts = target.substringBefore('?').split("/")
        if (parts.size < 3 || parts[0] != "" || parts[1] != secret) return notFound()
        val port = synchronized(lock) { port }
        if (parts.size == 3 && parts[2].endsWith(".json")) {
            val tag = parts[2].dropLast(5).toIntOrNull() ?: return notFound()
            val r = reader(tag) ?: return notFound()
            return try {
                Reply(200, "application/json", r.tileJson("http://127.0.0.1:$port/$secret/$tag/{z}/{x}/{y}.${r.ext}"))
            } catch (e: Exception) { fail("tilejson of ${r.path}: ${e.message}") }
        }
        val dot = if (parts.size == 6) parts[5].lastIndexOf('.') else -1
        if (parts.size != 6 || dot < 0 || parts[5].substring(dot + 1) !in setOf("mvt", "png", "webp")) return notFound()
        val tag = parts[2].toIntOrNull() ?: return notFound()
        val z = parts[3].toIntOrNull() ?: return notFound()
        val x = parts[4].toIntOrNull() ?: return notFound()
        val y = parts[5].substring(0, dot).toIntOrNull() ?: return notFound()
        if (z < 0 || z > 26 || x < 0 || y < 0 || x >= (1 shl z) || y >= (1 shl z)) return notFound()
        val r = reader(tag) ?: return notFound()
        if (parts[5].substring(dot + 1) != r.ext) return notFound()
        try {
            val tile = r.tile(z, x, y) ?: return Reply(204, "", ByteArray(0))
            // (T1324, scratch) a raster archive (the forest wash) has no feature ids to report or replay
            if (r.tileType == 1) {
                remember(tag, z, x, y)
                val layers = synchronized(lock) { watched[tag] }
                if (layers != null) report(tag, r, z, x, y, tile, layers)
            }
            return Reply(200, r.contentType, tile)
        } catch (e: Exception) {
            return fail("${r.path} $z/$x/$y: ${e.message}")
        }
    }
}
