"""(T1114) The App Store submission page does not carry a copy of the listing words, and the first-download size is ONE figure.

The words live in app/store-listing/listing.json (+ full-description.txt); `play-listing-push.py --appstore` prints them. The page
names that command and keeps only what is not in the source. Two drifts were found 2026-11-24: the category written two ways
and "about 480 MB" vs "approximately 500 MB"; this fails when a page quotes a listing field again or a size that is not the
source's `firstDownloadMB`.
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = json.loads((ROOT / "app/store-listing/listing.json").read_text())
PAGE = (ROOT / "docs/ios/APP-STORE-SUBMISSION.md").read_text()
MB = re.compile(r"(?:about|approximately)\s+(\d+)\s*MB")


def test_the_page_holds_none_of_the_listing_fields():
    fields = {k: SRC[k] for k in ("appStoreSubtitle", "appStorePromotionalText", "playShortDescription", "appStoreKeywords",
                                  "websiteHomeDescription", "featureGraphicWords", "creativeAssetLine")}
    fields["whatsNew proposal"] = SRC["whatsNew"]["appStoreFirstVersionProposal"]
    for line in (ROOT / "app/store-listing" / SRC["fullDescriptionFile"]).read_text().splitlines():
        if len(line.strip()) >= 40:
            fields[f"description line: {line[:30]}"] = line.strip()
    for name, text in fields.items():
        assert text not in PAGE, f"docs/ios/APP-STORE-SUBMISSION.md copies the listing field {name!r}: print it from the source"
    cat = SRC["categories"]["appStore"]
    assert f"Primary: {cat['primary']}" not in PAGE, "the page copies the category: name the --appstore output instead"
    assert "play-listing-push.py --appstore" in PAGE


def test_every_page_quotes_the_one_first_download_size():
    n = SRC["firstDownloadMB"]
    for rel in ("docs/ios/APP-STORE-SUBMISSION.md", "docs/ios/store/testflight-external.md", "docs/play/listing.md",
                "app/store-listing/full-description.txt"):
        sizes = {int(m) for m in MB.findall((ROOT / rel).read_text())}
        assert sizes <= {n}, f"{rel} states {sorted(sizes)} MB; the source's firstDownloadMB is {n}"
    assert MB.search(PAGE), "the review notes lost their first-download size"


def test_the_appstore_print_carries_the_size():
    out = subprocess.run([sys.executable, str(ROOT / "deploy/staging/play-listing-push.py"), "--appstore"],
                         capture_output=True, text=True, timeout=30).stdout
    assert f"about {SRC['firstDownloadMB']} MB" in out
