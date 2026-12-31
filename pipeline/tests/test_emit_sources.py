"""(T1333 step 3b) THE SOURCE REGISTRY REACHES THE APP ONE WAY: `python -m pipeline.tools.emit.sources` writes
app/packages/core/src/sources.generated.ts from `pipeline/common/sources.py`, the app reads it, and no app file types a
licence's url or words, or a credit row's words, a second time (AGENTS 40).

Mutations: hand-edit the generated file, change a registry value, or retype a licence url in an app file: each fails here.
"""
from __future__ import annotations

import dataclasses
import json
import re

import pytest

from pipeline.common import sources as R
from pipeline.common.curated import REPO_ROOT
from pipeline.tools.emit import sources as E

#: the app's source code (its tests, generated files and build output aside)
APP_CODE = ("app/packages", "app/workers/feeds/src", "app/apps/mobile/src")
_COMMENT = re.compile(r"/\*[\s\S]*?\*/|^\s*//[^\n]*", re.M)


def test_the_generated_file_is_current():
    assert E.main(["--check"]) == 0


def test_the_render_is_deterministic_and_sorted():
    a, b = E.render(), E.render()
    assert a == b and a.endswith(";\n") and "\r" not in a
    lic = re.search(r"export const LICENCES = (\{[\s\S]*?\n\}) as const;", a).group(1)
    assert list(json.loads(lic)) == sorted(json.loads(lic))
    order = json.loads(re.search(r"export const CREDIT_ORDER = (\[[\s\S]*?\]) as const;", a).group(1))
    assert order == list(R.CREDITS)                    # the page's order is the registry's, not the sort's


def test_a_licence_is_emitted_whole():
    """AGENTS 33: the whole block, as the app reads it."""
    assert ('  "oglBc": {\n'
            '    "attribution": "Contains information licensed under the Open Government Licence – British Columbia.",\n'
            '    "label": "Open Government Licence – British Columbia",\n'
            '    "link": null,\n'
            '    "short": "OGL-BC",\n'
            '    "url": "https://www2.gov.bc.ca/gov/content/data/policy-standards/data-policies/open-data/'
            'open-government-licence-bc"\n'
            '  },\n') in E.render()


def test_the_depth_row_is_ogl_bc_and_composed_from_its_datasets():
    """(owner 2026-11-30: "access only is acceptable risk") the lake depth vector charts are OGL-BC: no permission."""
    assert E.credits()["depth"] == {
        "name": "Lake depth maps (vector)", "from": "Province of British Columbia", "heading": "Province of British Columbia",
        "shows": "Depth lines and their numbers, in metres. Which lakes have a chart. Depths read from a lake's chart.",
        "licence": "oglBc",
        "wording": "Contains information licensed under the Open Government Licence – British Columbia.",
        "url": "https://catalogue.data.gov.bc.ca", "files": [], "also": []}
    assert E.credits()["runs"]["also"] == [
        {"licence": "oglCanada", "wording": "Contains information licensed under the Open Government Licence – Canada."}]


def test_the_osm_row_credits_the_access_points():
    assert E.credits()["osm"]["shows"] == (
        "Roads, towns and land on the basemap. Town names in search. Two side channels (Northrop Channel, Ruskin "
        "Channel). Boat launches, marinas and docks. Thirteen lake and pond outlines. Some local water names. Some bridges, dams and falls "
        "where a rule starts or ends. A short stretch of Weaver Creek. Some river place names. Offered under the ODbL in the app's public repository.")


def test_a_registry_change_makes_the_file_stale(monkeypatch):
    rows = dict(R.CREDITS)
    rows["depth"] = dataclasses.replace(rows["depth"], wording="Used with permission.")
    monkeypatch.setattr(R, "CREDITS", rows)
    assert E.main(["--check"]) == 1


def test_a_hand_edit_makes_the_file_stale(monkeypatch, tmp_path):
    edited = tmp_path / "sources.generated.ts"
    edited.write_text(E.OUT.read_text(encoding="utf-8").replace('"short": "OGL-BC"', '"short": "OGL BC"'),
                      encoding="utf-8")
    monkeypatch.setattr(E, "OUT", edited)
    assert E.main(["--check"]) == 1


def test_a_licence_the_app_cannot_name_is_refused(monkeypatch):
    lic = dict(R.LICENCES)
    lic["OGL-BC"] = dataclasses.replace(lic["OGL-BC"], app="")
    monkeypatch.setattr(R, "LICENCES", lic)
    with pytest.raises(ValueError, match="'OGL-BC' has no `app` key"):
        E.licences()


def typed_twice(base=REPO_ROOT, roots=APP_CODE) -> list:
    """Every app source file that types a licence's url, words or link, or a credit row's words or page, itself
    (comments aside)."""
    needles = {v for lic in R.LICENCES.values() for v in (lic.url, lic.attribution, lic.link) if v}
    needles |= {v for c in R.CREDITS.values() for v in (c.wording, c.url) if v}
    # an address a live read fetches is typed where it is read, and test_source_registry holds it to its dataset
    needles -= {d.where for d in R.DATASETS.values() if d.kind == R.LIVE}
    out = []
    for root in roots:
        for p in sorted((base / root).rglob("*")):
            if (p.suffix not in (".ts", ".tsx", ".js", ".mjs") or {"node_modules", "dist"} & set(p.parts)
                    or ".test." in p.name or p.name.endswith(".generated.ts")):
                continue
            code = _COMMENT.sub("", p.read_text(encoding="utf-8"))
            # whole values only: a fetch URL that runs on past a credit page's address is not a copy of it
            out += [f"{p.relative_to(base).as_posix()}: {n[:60]}" for n in sorted(needles)
                    if re.search(re.escape(n) + r"(?![\w/#?.=&%-])", code)]
    return out


def test_no_app_file_types_a_licence_or_a_credit_again():
    assert typed_twice() == []


def test_the_scan_finds_a_retyped_licence_but_not_a_comment(tmp_path):
    src = tmp_path / "app" / "packages"
    src.mkdir(parents=True)
    (src / "x.ts").write_text('// ODbL asks for "© OpenStreetMap contributors"\n/** "© OpenStreetMap contributors" */\n'
                              f'export const U = "{R.OGL_BC_URL}";\n', encoding="utf-8")
    (src / "x.test.ts").write_text(f'const U = "{R.OGL_BC_URL}";\n', encoding="utf-8")
    assert typed_twice(tmp_path, ("app/packages",)) == [f"app/packages/x.ts: {R.OGL_BC_URL[:60]}"]


def test_the_satellite_rows_say_which_app_and_that_the_phone_saves_offline():
    """(owner 2026-12-08) The phones save satellite for offline (the corridors, T1411); the web's Esri view is still
    online only. AGENTS 33: the whole words, as the Sources and licences page shows them.
    Mutation: put back "on the phone apps, online only" in pipeline/common/sources.py -> this test fails."""
    a = E.render()
    assert '"shows": "The Satellite view on the web app, online only.",' in a
    assert '"shows": "The Satellite view on the phone apps, and the satellite areas you save for offline use.",' in a
    assert "phone apps, online only" not in a
