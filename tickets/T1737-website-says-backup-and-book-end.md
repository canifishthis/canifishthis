# T1737 — The privacy page says the phone's backup keeps a copy; region pages say when the book ends

Status: PARTIAL — built, in its pull request; owner: see ## Owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1737 | The privacy page says the phone's backup keeps a copy; region pages say when the book ends | PARTIAL | — | owner: see ## Owner |

Release: next release
Affects: web app

Source: r7-promise-1 and r9-free-2 of the bug hunt of 2026-12-22. Dawson said yes to both on the All findings page (2026-12-22, no
notes). A yes is "it is a bug", not an agreement to the words.

- r7-promise-1: four sentences said spots and photos are only on the device and gone once the app is removed. The phone's own backup (Google
  account or iCloud) has held them since T732, which wrote new words that never reached the page. These are shorter and in the page's "I".
- `docs/play/data-safety.md` row 7 says the same. The answers in the store forms do not change: we never receive the backup.
- r9-free-2: region, letter, topic and changes pages say "Valid to Mar 31, 2027." after the release and its date, in the words the app's
  sources page has.
- On the yes: set `PRIVACY_EFFECTIVE` to the day the words go live.

## Owner
- [ ] 2026-12-22 — Agree to the four privacy sentences about the phone's backup, and to "Valid to Mar 31, 2027." on region pages (words in the pull request).
