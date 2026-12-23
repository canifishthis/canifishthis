# T1718 — Save the 191 live water addresses that were in no saved list

Status: OPEN — built, waiting to merge.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1718 | Save the 191 live water addresses that were in no saved list | OPEN | — | the pull request |

Release: this release
Affects: web app

Bug website-4 on the All findings page, to which the owner answered "Yes, a bug" (2026-12-22). 191 addresses of live water pages
(`/water/<name>`) were not in `app/seo/slug-map.json`. An address in no saved list is worked out again at each build, so a build
on new data can give it to another water, or change it, and a link from Google or a friend then finds nothing.

Here is only the list. The tool that saves new addresses at each release, and the stop for an unsaved one, are in T1714, which
waits until 1.1.0 is out because it changes the release tools. 1.1.0 has a new data build, so the list goes first.

Checked: the 191 are the ones the live site map serves, and none of the 19,864 saved before changed.
