# How long the 1.1.0 release candidates took on the Mac (T1493)

Times are Mountain Standard Time, read from the run logs. rc 5 is 2026-12-31, rc 6 and rc 7 are 2027-01-01.

| step | rc 5 | rc 6 | rc 7 |
|---|---|---|---|
| map data (atlas) | not noted | not noted | 08:04 to 08:25 |
| data stages | not noted | not noted | 08:27 to 09:04 (reach 6m37, tiles 15m53, deliver 15m09) |
| staging feeds | 18:05:31 to 18:06:50 | 02:54:55 to 02:56:38 | 09:23:15 to 09:24:34 |
| staging release | 18:06:50 to 18:49:03 (preflight 571 s, follows 1,897 s) | four tries, 02:56:58 to about 06:48 | 09:41:31 to 10:23:44 |
| claim | 18:58:09 | 06:49:43 | 10:24:07 |
| gate passed | 19:55:04 | 07:23:18 | 11:20:13 (fast-fail 1,534 s, to 10:50) |
| uploads, Android and iPhone | 19:56:15, 19:56:30 | 07:24:39, 07:24:51 | 11:21:41 to 11:21:54 |
| speed report | 20:44:30 to 21:23:28 (third try) | 07:27:48 to 08:02 | to 12:01 |
| staging site green | 20:46 (82 min, one rerun) | not noted | 12:21:58 (third run) |

Lost time: rc 6's release stopped at once, then failed its tests (02:58:24 to 03:44:53), then lost the network (05:59:09 to
06:40:32). rc 7's site deploy failed twice: once on `ERR_CERT_VERIFIER_CHANGED`, once on a download the app cancels on purpose.
The smoke now accepts that one when the same file then comes in whole (`app/tools/smoke-missing.mjs`).
