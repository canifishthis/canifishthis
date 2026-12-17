// (T1155) Mac harness for the Kotlin readers: `ids <archive> <list>` prints the same lines as tools/reference.mjs;
// `serve <archive>` runs the real HTTP server (tools/swift-http-check.sh curls it); see NOTES.txt.
import ca.canifishthis.tileserver.MvtIds
import ca.canifishthis.tileserver.PmTilesReader
import ca.canifishthis.tileserver.TileServer
import java.io.File
import java.security.MessageDigest

fun hex(b: ByteArray) = b.joinToString("") { "%02x".format(it) }
fun sha(b: ByteArray) = MessageDigest.getInstance("SHA-256").digest(b)

fun main(a: Array<String>) {
    if (a.size < 2) { System.err.println("usage: harness ids|serve <archive> [list]"); System.exit(2) }
    if (a[0] == "ids") {
        val r = PmTilesReader(a[1])
        for (line in File(a[2]).readLines().filter { it.isNotEmpty() }) {
            val p = line.split("/").map { it.toInt() }
            val t = r.tile(p[0], p[1], p[2])
            if (t == null) { println("$line\tnone"); continue }
            val res = MvtIds.read(t, null)
            val desc = res.layers.keys.sorted().joinToString(";") { n ->
                val ids = res.layers[n]!!
                val h = hex(sha(ids.joinToString(",").toByteArray())).substring(0, 16)
                "$n:${ids.size}:${if (res.tooBig > 0) "BIG" else h}"
            }
            println("$line\t${hex(sha(t))}\t$desc")
        }
    } else if (a[0] == "bench") {
        // (T1445) `bench <archive> <list> [repeats]`: microseconds per tile read + decompress, after one warm-up pass
        val r = PmTilesReader(a[1])
        val tiles = File(a[2]).readLines().filter { it.isNotEmpty() }.map { l -> l.split("/").map { it.toInt() } }
        val reps = if (a.size > 3) a[3].toInt() else 20
        var bytes = 0L
        for (p in tiles) bytes += r.tile(p[0], p[1], p[2])?.size ?: 0
        val t0 = System.nanoTime()
        for (i in 0 until reps) for (p in tiles) bytes += r.tile(p[0], p[1], p[2])?.size ?: 0
        println("%.1f us/tile over %d tiles x %d (%d MB decoded)".format((System.nanoTime() - t0) / 1000.0 / (reps * tiles.size), tiles.size, reps, bytes / 1_000_000))
    } else if (a[0] == "serve" || a[0] == "serve-late") {
        val server = TileServer({ System.err.println(it) }, { tag, z, x, y, layers ->
            System.err.println("onTileIds tag=$tag $z/$x/$y ${layers.mapValues { it.value.size }}")
        })
        server.start()
        val (url, tag) = server.register(a[1])
        // serve-late: no watch until stdin says "watch" (T1155: the map asks for tiles before the colouring watches)
        if (a[0] == "serve") server.watch(tag, listOf("lake", "stream"))
        println(url)
        System.out.flush()
        while (true) {
            when (readLine() ?: break) {
                "kill" -> { server.simulateListenerDeath(); println("killed") }
                "revive" -> { server.revive(); println("revived") }
                "stats" -> println(server.stats())
                "watch" -> { server.watch(tag, listOf("lake", "stream")); println("watched") }
                else -> break
            }
            System.out.flush()
        }
        System.exit(0)
    }
}
