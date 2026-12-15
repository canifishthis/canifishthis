package ca.canifishthis.bgdownload

import java.io.File
import java.nio.file.Files
import kotlin.random.Random
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

/**
 * (T1590) The claim across file systems (`TailMove.claim`): the file whole at `dest`, never twice on disk, and a claim
 * killed at any step resumed by the next one without a second download. `rename` fails for the downloader's file (as across mounts) and works for the `.claim` beside `dest`;
 * `stop` throws at the step a kill comes at.
 */
class TailMoveTest {
  private lateinit var dir: File
  private val body = Random(7).nextBytes(10_300_000)
  private val chunk = 1 shl 20
  /** across mounts: the downloader's file never renames; the `.claim` beside `dest` (the same folder) does */
  private val renameOnly: (File, File) -> Boolean = { a, b -> a.name.endsWith(".claim") && a.renameTo(b) }

  private class Killed : RuntimeException("killed")

  @Before fun setUp() { dir = Files.createTempDirectory("tailmove").toFile() }

  private fun src(bytes: ByteArray = body) = File(dir, "dl").apply { writeBytes(bytes) }
  private val dest get() = File(dir, "release/atlas.pmtiles.part")

  private fun assertClaimed(s: File) {
    assertArrayEquals(body, dest.readBytes())
    assertFalse("the source is deleted", s.exists())
    assertFalse(File("${dest.path}.claim").exists())
    assertFalse(File("${dest.path}.claim.src").exists())
  }

  @Test fun freshMoveIsTheFileAndTheSourceGoes() {
    val s = src()
    TailMove.claim(s, dest, 1, chunk, renameOnly)
    assertClaimed(s)
  }

  @Test fun aRenameWhereItWorks() {
    val s = src()
    TailMove.claim(s, dest, 1, chunk)
    assertClaimed(s)
  }

  @Test fun eachCutTakesOneChunkOffTheSourceOnlyAfterItIsInTheClaim() {
    val s = src()
    val claim = File("${dest.path}.claim")
    val lengths = mutableListOf<Long>()
    TailMove.claim(s, dest, 1, chunk, renameOnly) { step ->
      if (step == TailMove.Step.SYNCED) {
        // the bytes about to be cut are already in the claim, at their own offset
        val at = maxOf(0L, s.length() - chunk).toInt()
        assertArrayEquals(body.copyOfRange(at, s.length().toInt()), claim.readBytes().copyOfRange(at, s.length().toInt()))
      }
      if (step == TailMove.Step.CUT) lengths.add(s.length())
    }
    val want = generateSequence(body.size.toLong()) { maxOf(0L, it - chunk) }.drop(1).takeWhile { true }
      .take(lengths.size).toList()
    assertEquals(want, lengths)
    assertEquals(0L, lengths.last())
    assertClaimed(s)
  }

  @Test fun aKillAtEveryStepIsResumedWithoutLosingTheJobsFile() {
    for (step in TailMove.Step.values()) for (nth in listOf(1, 3)) {
      if (nth > 1 && step !in setOf(TailMove.Step.SYNCED, TailMove.Step.CUT)) continue
      dir.deleteRecursively(); dir.mkdirs()
      val s = src()
      var seen = 0
      try {
        TailMove.claim(s, dest, 1, chunk, renameOnly) { if (it == step && ++seen == nth) throw Killed() }
        throw AssertionError("$step: not stopped")
      } catch (_: Killed) { }
      // the job's file stays on disk until the claim is done (the downloader reports the job present)
      assertTrue("$step/$nth: the source stays", s.exists())
      TailMove.claim(s, dest, 1, chunk, renameOnly)
      assertClaimed(s)
    }
  }

  @Test fun aStaleLongerClaimOfAnotherJobIsStartedOverNeverMerged() {
    // job 1 stopped part way through a 10.3 MB move; job 2 (queued again) brought a shorter body
    val s1 = src()
    try { TailMove.claim(s1, dest, 1, chunk, renameOnly) { if (it == TailMove.Step.CUT) throw Killed() } } catch (_: Killed) { }
    s1.delete()
    val shorter = body.copyOfRange(0, 6_000_000)
    val s2 = File(dir, "dl2").apply { writeBytes(shorter) }
    TailMove.claim(s2, dest, 2, chunk, renameOnly)
    assertArrayEquals(shorter, dest.readBytes())
    assertFalse(s2.exists())
  }

  @Test fun theSameJobAfterItsSourceWasReplacedWholeIsStartedOver() {
    // a sidecar of this job, but a source as long as the move's start: everything is moved again (nothing trusted)
    val s = src()
    try { TailMove.claim(s, dest, 1, chunk, renameOnly) { if (it == TailMove.Step.SYNCED) throw Killed() } } catch (_: Killed) { }
    s.writeBytes(body)
    TailMove.claim(s, dest, 1, chunk, renameOnly)
    assertClaimed(s)
  }

  @Test fun anEmptyFile() {
    val s = src(ByteArray(0))
    TailMove.claim(s, dest, 1, chunk, renameOnly)
    assertEquals(0L, dest.length())
    assertFalse(s.exists())
  }

  @Test fun aGoneSourceIsAnError() {
    val s = File(dir, "missing")
    try { TailMove.claim(s, dest, 1, chunk, renameOnly); throw AssertionError("no error") }
    catch (e: IllegalStateException) { assertTrue(e.message!!.contains("gone")) }
  }
}
