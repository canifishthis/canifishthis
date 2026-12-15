package ca.canifishthis.bgdownload

import java.io.File
import java.io.RandomAccessFile

/**
 * (T1590) A MOVE ACROSS FILE SYSTEMS THAT NEVER HOLDS THE FILE TWICE. The system's downloader writes into the app's external
 * files folder (`/sdcard/Android/data/<app>/files/bg-download`, a FUSE mount) and the release is read from the app's own
 * files (`/data/data/<app>/files`, the block device): a rename between them fails (EXDEV), and the copy it fell back to held
 * source and copy at once (the atlas, 144.5 MB, twice for a moment: 770 -> ~914 MB at an update's peak, measured T1590 step 1).
 *
 * The bytes move from the END, a chunk at a time: the chunk is written at its own offset in `to` (made sparse to the full
 * length first, so only the written chunks take room), `to` is synced, and only then is `from` cut to the chunk's start.
 * At any moment the two hold the file once plus at most one chunk (`CHUNK`, the JS `CLAIM_CHUNK`).
 *
 * A move stopped part way (the app killed, the phone rebooted) is RESUMED by the next call with the same two files: `from`
 * holds [0, from.length) and `to` holds [from.length, to.length) — the cut is made only after the chunk beyond it is synced,
 * so whatever survives, the bytes past `from`'s end are in `to`. `to` is trusted only when `from` is shorter than it (a cut
 * happened); a `to` left from another file, or a `from` as long as it, is started over. The caller verifies the result's
 * sha256 before anything uses it, so a move that went wrong some other way is refused, never read.
 */
object TailMove {
  const val CHUNK = 4 * 1024 * 1024

  fun move(from: File, to: File, chunk: Int = CHUNK) {
    val total: Long
    RandomAccessFile(from, "rw").use { src ->
      RandomAccessFile(to, "rw").use { dst ->
        val have = src.length()
        if (dst.length() <= have) dst.setLength(have)        // a fresh move (or one with nothing cut yet): sparse, full size
        total = dst.length()
        val buf = ByteArray(chunk)
        var at = have
        while (at > 0) {
          val n = minOf(chunk.toLong(), at).toInt()
          val start = at - n
          src.seek(start)
          src.readFully(buf, 0, n)
          dst.seek(start)
          dst.write(buf, 0, n)
          dst.fd.sync()                                      // the chunk is safe in `to` before it leaves `from`
          src.setLength(start)
          at = start
        }
      }
    }
    if (to.length() != total) throw IllegalStateException("moved ${to.length()} of $total bytes into ${to.path}")
    if (!from.delete()) throw IllegalStateException("${from.path} could not be deleted after its move")
  }
}
