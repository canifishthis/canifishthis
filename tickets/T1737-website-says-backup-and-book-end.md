# T1737 — The privacy page says the phone's backup keeps a copy; region pages say when the book ends

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1737 | The privacy page says the phone's backup keeps a copy; region pages say when the book ends | IN PROGRESS | — | the pull request; on the go-live day check the privacy page's date |

Release: this release
Affects: web app

Source: r7-promise-1 and r9-free-2 of the bug hunt of 2026-12-22. Dawson said yes to both on the All findings page (2026-12-22, no
notes). A yes is "it is a bug", not an agreement to the words.

- r7-promise-1: four sentences said spots and photos are only on the device and gone once the app is removed. The phone's own backup (Google
  account or iCloud) has held them since T732, which wrote new words that never reached the page. These are shorter and in the page's "I".
- `docs/play/data-safety.md` row 7 says the same. The answers in the store forms do not change: we never receive the backup.
- r9-free-2: region, letter, topic and changes pages say "Valid to Mar 31, 2027." after the release and its date, in the words the app's
  sources page has.
- `PRIVACY_EFFECTIVE` is December 31, 2026, the planned go-live day. If that day moves, change it before the final tag.

## Owner
- [x] 2026-12-23 — The four privacy sentences about the phone's backup. Dawson, on the card "fix the privacy page, which leaves out the phone's own backup?": "Use the new words".
- [x] 2026-12-23 — "Valid to Mar 31, 2027." on region pages. Dawson, on the card with the list of small new words: "Use them all".
- [ ] 2026-12-31 — Is December 31 still the day the website goes live? The privacy page gives it as its date.
