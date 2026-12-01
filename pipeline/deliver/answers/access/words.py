"""(T1357) EVERY WORD THE ACCESS TAGS SAY, in one table. Python writes each page's tags and tap sentence whole; the app
draws them as given (T1358) and holds none of these words. All are PROPOSALS (owner 2026-12-01, T1191 option A: "his
already-seen proposals"); a change here is a data release, proved by `app/fixtures/access/` and `check.py`.

Plain short words for a reader whose first language is not English (owner 2026-11-30): one fact per sentence, no idiom.
"""
from __future__ import annotations

from typing import Dict, Tuple

#: the access tiers in the order the tags are drawn: strongest first (bundle `access.TIERS`)
ORDER: Tuple[str, ...] = ("no_access", "permit", "reserve", "private")

#: a tier's tag. `on` when the land covers ALL of the subject (>= `ALL_PERMILLE`), `crosses` on any other touch (owner
#: 11-27 Q6: "if the water goes through indigenous at all"; Q5: private land "like indegenous"); no_access and permit
#: have one word whatever the share.
TAG: Dict[str, Dict[str, str]] = {
    "no_access": {"on": "No public access", "crosses": "No public access"},
    "permit": {"on": "Permit needed", "crosses": "Permit needed"},
    "reserve": {"on": "On Indigenous land", "crosses": "Crosses Indigenous land"},
    "private": {"on": "On private land", "crosses": "Crosses private land"},
}

#: the tag drawn in the warning colour (T1358: "No public access" in the amber, the rest plain)
WARN = frozenset({"no_access"})

#: what a page is about: a part of a water of several parts (or a joined span of them), a water of one part, an unnamed
#: section (its page is its own)
SUBJECT: Dict[str, str] = {"part": "this part", "water": "this water", "section": "this section"}

#: a share in words. ALL at or over 995 permille ("All"), UNDER under 10 permille ("Under 1%"), else "About N%" with N
#: the share in whole percent, a half rounded up
ALL_PERMILLE = 995
UNDER_PERMILLE = 10
SHARE_ALL = "All"
SHARE_UNDER = "Under 1%"
SHARE_ABOUT = "About {n}%"

#: the sentence a tap opens: one per tag, in the tags' order. `{lead}` is the share and, in the FIRST sentence (or when
#: the share is "All"), "of <subject>": "About 52% of this part", then "About 7%", "All of this part". `{names}` the
#: tier's area names (no_access and permit: "A", "A and B", "A, B and C"; reserve: "A, B"). A tier whose areas are
#: all nameless takes its `nameless` sentence (the private land always: it has no names).
SENTENCE: Dict[str, Dict[str, str]] = {
    "no_access": {
        "named": "{lead} is in {names}. The public may not go there. Fishing rules do not give you the right to go there.",
        "nameless": "{lead} is on land the public may not enter. Fishing rules do not give you the right to go there."},
    "permit": {"named": "{lead} is in {names}. You need a permit to go there.",
               "nameless": "{lead} is on land where you need a permit."},
    "reserve": {"named": "{lead} is on Indigenous land ({names}).", "nameless": "{lead} is on Indigenous land."},
    "private": {"named": "{lead} is on private land.", "nameless": "{lead} is on private land."},
}
LEAD_FIRST = "{share} of {subject}"
LEAD_NEXT = "{share}"
NAME_SEP = ", "
NAME_AND = " and "
