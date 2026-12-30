# T2137 — A recreation site is on the lake that it is named for

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2137 | A recreation site is on the lake that it is named for | IN PROGRESS | — | the Mac: the list of sites that move, before it is accepted; merge |

Release: this release
Affects: data

Source: the second bug hunt of 1.1.0 (y4-2). Owner 2026-12-29, on the findings page: yes.

Skimikin Lake's launch and 57 camp sites stood on Tappen Creek, and Graveyard Lake West's on Cluculz Creek. Within 500 m, a lake whose name
stands in the site's name wins over a nearer water now. All its names count: the Freshwater Atlas's three, and those of `name_variants.json`
(Eulatazella Lake is Graveyard in the stocking records). A name without a word for a lake counts only with "Lake" after it.
A site named for several lakes ("Cecil / Roberts Lake") is on the nearest of them.

## For the Mac
1. List every site whose water changes between the old and the new facts, and look at each.
2. Skimikin Lake and Eulatazella Lake have their launch and camp sites. If Skimikin has not, print the shapes near the site.
