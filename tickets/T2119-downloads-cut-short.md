# T2119 — downloads: bytes thrown away with no signal, a lost small file, data taken back, Low Data Mode

Status: IN PROGRESS, in its pull request (owner's yes on the findings page, card `hunt2-downloads`, 2026-12-29)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2119 | downloads: bytes thrown away with no signal, a lost small file, data taken back, Low Data Mode | IN PROGRESS | — | independent review; Mac test on both phones |

Release: this release
Affects: mobile app

1. **No signal for 20 s threw away a first download** (100 of 118 MB in the test). A kept Wi-Fi-only download that waits while mobile data is
   allowed is queued again from zero after 20 s (T756). That rule also counted "no network at all". Now it counts only while mobile data or a
   hotspot is up (reason 3); Android's module lets the phone's active network decide between 2 and 3.
2. **A small file lost when Android ended the app during the change-over.** The cause, proven by a test: a finished data file was taken from
   the system's downloader (which then forgets it), read, and removed before the install had written it in place. It now stays beside its
   place (`<path>.dl`) until it is written, and the next start, with or without signal, takes it from there.
3. **Data taken back.** A release that was withdrawn while its files came was still put in use at the next start with no signal. When the
   server names the release in use, the kept manifest and its downloads go (`Booted.takenBack`).
4. **iPhone, Wi-Fi in Low Data Mode** counts as Wi-Fi: a first install that waited for Wi-Fi sat at 0 % on one.

Left: a download already being put in place when its release is taken back finishes; the check after it goes back to the server's release.

Mac test: see the pull request.
