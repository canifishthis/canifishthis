"""LICENCE RECORDS IN DATA FILES (owner 2026-10-28): the repo is public, so a committed file holding OpenStreetMap-derived
data says so IN the file, and is offered under the ODbL. JSON has no comments, so the record is a top-level `_licence`
key (`odbl(...)`); a file that used to be a bare list becomes `{"_licence": ..., "<key>": [...]}` and its readers take
the list through `entries`. Every file it applies to is listed in `data/LICENSE-ODbL.md`.

A record and not a fact any build reads: no loader may let `_licence` change an output (tests pin that).
Not legal advice — the owner's decision, recorded.
"""
from __future__ import annotations

from typing import Any

ODBL_URL = "https://opendatacommons.org/licenses/odbl/1-0/"
OSM_COPYRIGHT = "https://www.openstreetmap.org/copyright"
NOTICE = "data/LICENSE-ODbL.md"  # path-label: the repo-relative name written into each _licence record, never opened


def odbl(applies_to: str) -> dict:
    """The `_licence` record for OpenStreetMap-derived data; `applies_to` names which entries / fields it covers."""
    return {"spdx": "ODbL-1.0", "attribution": "© OpenStreetMap contributors", "applies_to": applies_to,
            "url": ODBL_URL, "source": OSM_COPYRIGHT, "notice": NOTICE}


#: (T1333) THE LICENCES A FETCHED SOURCE FILE MAY CARRY: the `_licence` record of each file under `data/source/` that
#: `data/fetch_data.py` writes (its DATASETS entry's `licence`, copied into its `<stem>.source.json`). `spdx` where SPDX
#: has an id, else `name`; `attribution` is the licence's own required words, verbatim (NOTICE says the same).
LICENCES = {
    "OGL-BC": {"name": "Open Government Licence - British Columbia",
               "attribution": "Contains information licensed under the Open Government Licence - British Columbia.",
               "url": "https://www2.gov.bc.ca/gov/content/data/policy-standards/data-policies/open-data/"
                      "open-government-licence-bc"},
    "OGL-Canada-2.0": {"spdx": "OGL-Canada-2.0",
                       "attribution": "Contains information licensed under the Open Government Licence - Canada.",
                       "url": "https://open.canada.ca/en/open-government-licence-canada"},
    "ODbL-1.0": {"spdx": "ODbL-1.0", "attribution": "© OpenStreetMap contributors", "url": ODBL_URL,
                 "notice": NOTICE},
    # (T1332) the water facts' two other sources
    "CC0-1.0": {"spdx": "CC0-1.0", "attribution": "Weller, J.D. et al. (2023), CC0, Zenodo 10.5281/zenodo.8048298",
                "url": "https://creativecommons.org/publicdomain/zero/1.0/"},
    "CC-BY-NC-SA-4.0": {"spdx": "CC-BY-NC-SA-4.0",
                        "attribution": "Canadian Aquatic Barriers Database, Canadian Wildlife Federation "
                                       "(CC BY-NC-SA 4.0)",
                        "url": "https://creativecommons.org/licenses/by-nc-sa/4.0/"},
}

#: the publishers a source file's record may name (each gets its NOTICE section and its app credit row, T1333 step 3)
PROVINCE = "Province of British Columbia"
DFO = "Fisheries and Oceans Canada"
ECCC = "Environment and Climate Change Canada"
OSM = "OpenStreetMap contributors"
PROTOMAPS = "Protomaps; OpenStreetMap contributors"
WELLER = "Weller, J.D. et al. (2023)"
CWF = "Canadian Wildlife Federation"


def source_licence(licence: str, publisher: str, source: str, applies_to: str) -> dict:
    """(T1333) The `_licence` record of one fetched source file, in the shape `odbl` gave the OSM files (T235): the
    licence (`LICENCES`, refused when unknown), who publishes the data, `source` the dataset's own page, `applies_to`
    what in the file it covers. A record, never read by a build (as `odbl`)."""
    if licence not in LICENCES:
        raise ValueError(f"no licence {licence!r}: one of {', '.join(LICENCES)} (pipeline.common.licence.LICENCES)")
    if not (publisher and source and applies_to):
        raise ValueError(f"a {licence} record names its publisher, its source page and what it applies to")
    return {**LICENCES[licence], "publisher": publisher, "source": source, "applies_to": applies_to}


def entries(doc: Any, key: str) -> list:
    """The list a licensed file holds under `key` (`{"_licence": ..., key: [...]}`). A bare list (the shape before the
    record, and a test's fixture) passes through. A dict without `key` raises: never an empty list."""
    if isinstance(doc, list):
        return doc
    if isinstance(doc, dict) and isinstance(doc.get(key), list):
        return doc[key]
    raise ValueError(f"expected a list, or a dict with a {key!r} list (a licensed file), got "
                     f"{type(doc).__name__}{' keys ' + str(sorted(doc)[:6]) if isinstance(doc, dict) else ''}")
