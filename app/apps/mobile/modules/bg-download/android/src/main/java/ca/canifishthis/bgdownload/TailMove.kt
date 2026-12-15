package ca.canifishthis.bgdownload

import java.io.File
import java.io.FileOutputStream
import java.io.RandomAccessFile

/**
 * (T1590) A CLAIM ACROSS FILE SYSTEMS THAT NEVER HOLDS THE FILE TWICE. The system's downloader writes into the app's
 * external files folder (`/sdcard/Android/data/<app>/files/bg-download`, a FUSE mount) and the release is read from the
 * app's own files (`/data/data/<app>/files`, the block device): a rename between them fails (EXDEV), and the copy it fell
 * back to held source and copy at once (the atlas, 144.5 MB, twice for a moment: 770 -> ~914 MB at an update's peak,
 * measured T1590 step 1).
 *
 * `claim`: a rename where it works; else the bytes move from the END into `<dest>.claim`, a chunk at a time — the chunk is
 * written at its own offset (the file is made sparse to the full length first, so only written chunks take room), synced,
 * and only then cut off the source. At any moment the two hold the file once plus at most one chunk (`CHUNK`, the JS
 * `CLAIM_CHUNK`). Then `<dest>.claim` is renamed onto `dest`, and only after that is the (by then empty) source deleted.
 *
 * A claim stopped anywhere (the app killed, the phone rebooted) is RESUMED by the next one for the same job: the source
 * stays on disk (empty once all is moved) until the rename, so the downloader still reports the job's file present and the
 * app claims it again instead of downloading it again. A move is resumed only when its sidecar `<dest>.claim.src` (written
 * and synced before the first cut) names the same job and the length the source had when the move began, and that length
 * is the `.claim`'s: a `.claim` left by another job (a re-queued download, a shorter body) is started over, never merged.
 * The caller verifies the result's sha256 before anything uses it.
 */
object TailMove {
  const val CHUNK = 4 * 1024 * 1024

  /** The steps a test can stop the claim at (`stop` throws there, as a kill would). */
  enum class Step { SIDECAR, SIZED, SYNCED, CUT, MOVED, RENAMED }

  /**
   * Claim `src` (the downloader's file of job `job`) onto `dest`, replacing it. `rename` is the same-file-system rename (a
   * test passes one that fails, as across mounts).
   */
  fun claim(src: File, dest: File, job: Long, chunk: Int = CHUNK,
            rename: (File, File) -> Boolean = { a, b -> a.renameTo(b) }, stop: (Step) -> Unit = {}) {
    dest.parentFile?.mkdirs()
    val moving = File("${dest.path}.claim")
    val side = File("${dest.path}.claim.src")
    // a move that reached its rename and was stopped before the (empty) source was deleted: the file is in place. An
    // empty source with a file at `dest` and no move under way is never renamed over it (the sha256 check decides)
    if (!moving.exists() && src.exists() && src.length() == 0L && dest.exists() && dest.length() > 0) {
      side.delete(); src.delete(); return
    }
    val begun = readSide(side)
    if (!src.exists()) throw IllegalStateException("${src.path}: the download's file is gone")
    if (!moving.exists()) {
      if (dest.exists()) dest.delete()
      if (rename(src, dest)) { side.delete(); return }
    }
    move(src, moving, side, job, begun, chunk, stop)
    stop(Step.MOVED)
    if (dest.exists()) dest.delete()
    if (!rename(moving, dest)) throw IllegalStateException("${moving.path} could not be renamed onto ${dest.path}")
    stop(Step.RENAMED)
    side.delete()
    if (!src.delete()) throw IllegalStateException("${src.path} could not be deleted after its move")
  }

  /** The sidecar's job and starting length, or null (absent or unreadable: a move is then started over). */
  private fun readSide(side: File): Pair<Long, Long>? {
    if (!side.exists()) return null
    val parts = side.readText().trim().split(" ")
    val job = parts.getOrNull(0)?.toLongOrNull() ?: return null
    val length = parts.getOrNull(1)?.toLongOrNull() ?: return null
    return job to length
  }

  private fun move(from: File, to: File, side: File, job: Long, begun: Pair<Long, Long>?, chunk: Int,
                   stop: (Step) -> Unit) {
    val have = from.length()
    val resume = begun != null && begun.first == job && to.exists() && to.length() == begun.second && have <= begun.second
    if (!resume) {
      to.delete()
      FileOutputStream(side).use { it.write("$job $have".toByteArray()); it.fd.sync() }
      stop(Step.SIDECAR)
      RandomAccessFile(to, "rw").use { it.setLength(have) }           // sparse, full size: the chunks fill it
      stop(Step.SIZED)
    }
    val total = to.length()
    RandomAccessFile(from, "rw").use { src ->
      RandomAccessFile(to, "rw").use { dst ->
        val buf = ByteArray(chunk)
        var at = src.length()
        while (at > 0) {
          val n = minOf(chunk.toLong(), at).toInt()
          val start = at - n
          src.seek(start)
          src.readFully(buf, 0, n)
          dst.seek(start)
          dst.write(buf, 0, n)
          dst.fd.sync()                                      // the chunk is safe in `to` before it leaves `from`
          stop(Step.SYNCED)
          src.setLength(start)
          stop(Step.CUT)
          at = start
        }
      }
    }
    if (to.length() != total) throw IllegalStateException("moved ${to.length()} of $total bytes into ${to.path}")
  }
}
