"""T1755 (owner 2026-12-23: "Yes, use all of them"): a cut's label is said to an angler, so it holds no shorthand of ours."""
import json
import re

from pipeline.tests import under_test

SHORT = re.compile(r"~|\bd/s\b|\bu/s\b|\b(Lk|Ck|Rd|FSR|IPP|confl|approx)\b|\bProv\.|\bup of\b")
#: "<place> — d/s sign": `place_names.cut_name` says these two in full ("downstream sign at the Kitimat Hatchery outfall")
SAID_IN_FULL = {"Kitimat Hatchery outfall — d/s sign", "Kitimat Hatchery outfall — u/s sign"}


def test_no_curated_label_is_written_in_shorthand():
    doc = json.loads(under_test.curated().waters.cuts.read_text(encoding="utf-8"))
    labels = {s["label"] for w in doc["waterbodies"] for s in w["splits"] if s.get("label")}
    assert {x for x in labels if SHORT.search(x)} == SAID_IN_FULL
    assert "main logging road bridge about 2.4 km below Chehalis Lake" in labels and "Moffat Falls" in labels
