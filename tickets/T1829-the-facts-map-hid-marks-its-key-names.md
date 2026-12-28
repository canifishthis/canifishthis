# T1829 — A lake's Facts map opened without marks its key names

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1829 | A lake's Facts map opened without marks its key names | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt, round 11 (r11-land-2), confirmed by the owner on the findings page.

## What was wrong
The map was framed on the lake's box alone. On 45 of 870 lakes a boat launch or a campground stands outside it. The key said "boat launch"
and the map showed none until a drag. On three lakes the drag limit hid it for good.

## What changes
The map opens on the whole lake and all its marks (`boxWithMarks`), and may be dragged that far. The phone's window on the main map uses the same
box. Measured on the staging release of 2026-12-23: of 873 lakes with marks, 192 open a little further out; two of them (Grizzly, Haggkvist)
by more than one zoom step.

## Not here
A river's public dock or marina is not named in Facts (r11-land-3, also a yes). Some of those "docks" are fishing spots, the Vedder's among
them, so the data is put right first, at the next data build.

## Owner
- [x] 2026-12-23 — Is it a bug that the map opens without the marks of its key? (r11-land-2) yes: "should show whole water?" It does: the
  whole lake is always in the picture.
