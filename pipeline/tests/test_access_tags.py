"""(T1357) The access tags, written whole by Python: the composer (`answers/access/tags.py`), its words (`words.py`), the
release file (`release/access_tags.py`), the whole-release check (`check.py`) and the shared vectors
(`app/fixtures/access/`, `pipeline.tools.emit.access_vectors`). Whole strings, never a fragment (AGENTS 33)."""
from __future__ import annotations

import json
import sqlite3
from fractions import Fraction

import pytest

from pipeline.deliver.answers.access import check as C
from pipeline.deliver.answers.access import tags as T
from pipeline.deliver.release import access_tags as F


def sec(m, *areas, **union):
    return T.Sec(m, tuple(areas), union)


# ---- the words -----------------------------------------------------------------------------------------------------

@pytest.mark.parametrize("pm, words", [(1000, "All"), (995, "All"), (994, "About 99%"), (525, "About 53%"),
                                       (524, "About 52%"), (10, "About 1%"), (9, "Under 1%"), (1, "Under 1%")])
def test_a_share_in_words(pm, words):
    assert T.share_words(Fraction(pm, 1000)) == words


def test_the_cowichan_sentence_whole():
    """The owner's sheet (2026-12-01): a reserve the part crosses, the second reserve under 1% counted (any touch, no
    floor: owner 11-27 Q6), private land after it without the subject again."""
    f = T.frame([sec(800, ("reserve", "Cowichan 1", 650), ("reserve", "Cowichan 9", 6), ("private", "", 80),
                     reserve=650, private=80),
                 sec(200, ("reserve", "Cowichan 1", 10), reserve=10)], "part")
    assert f == {"tags": [{"tier": "reserve", "tag": "Crosses Indigenous land", "warn": False,
                           "areas": ["Cowichan 1", "Cowichan 9"]},
                          {"tier": "private", "tag": "Crosses private land", "warn": False, "areas": []}],
                 "text": "About 52% of this part is on Indigenous land (Cowichan 1, Cowichan 9). "
                         "About 6% of this part is on private land."}


def test_no_access_and_permit_and_all_say_their_subject():
    f = T.frame([sec(100, ("no_access", "Coquitlam Watershed", 1000), ("permit", "UBC Forest", 400),
                     ("private", "", 1000), no_access=1000, permit=400, private=1000)], "water")
    assert [t["tag"] for t in f["tags"]] == ["No public access", "Permit needed", "On private land"]
    assert [t["warn"] for t in f["tags"]] == [True, False, False]
    assert f["text"] == ("All of this water is in Coquitlam Watershed. The public may not go there. A fishing licence "
                         "does not change this. About 40% of this water is in UBC Forest. You need a permit to go "
                         "there. All of this water is on private land.")


def test_nameless_land_is_said_once_without_a_name():
    f = T.frame([sec(100, ("no_access", "", 300), ("permit", "", 200), no_access=300, permit=200)], "part")
    assert f["text"] == ("About 30% of this part is on land the public may not enter. A fishing licence does not "
                         "change this. About 20% of this part is on land where you need a permit.")
    assert [t["areas"] for t in f["tags"]] == [[], []]


def test_overlapping_reserves_read_their_union_not_their_sum():
    """Malahat 11 / Malahat First Nation / Malahat Nation each over 66% of one part: the union says 66%, "Crosses"
    (the summed rows would read 198% and say "On")."""
    f = T.frame([sec(1000, ("reserve", "Malahat 11", 662), ("reserve", "Malahat First Nation", 662),
                     ("reserve", "Malahat Nation", 662), reserve=662)], "part")
    assert f["tags"][0]["tag"] == "Crosses Indigenous land"
    assert f["text"] == ("About 66% of this part is on Indigenous land (Malahat 11, Malahat First Nation, "
                         "Malahat Nation).")


def test_a_section_with_no_land_is_the_empty_frame_and_a_lone_section_needs_no_length():
    assert T.frame([sec(None)], "section") == {"tags": [], "text": ""}
    assert T.frame([sec(None, ("private", "", 300), private=300)], "section")["text"] == \
        "About 30% of this section is on private land."


def test_a_subject_of_several_sections_with_one_unmeasured_is_refused():
    with pytest.raises(T.AccessTagsError, match="no length"):
        T.frame([sec(None, ("private", "", 300), private=300), sec(100)], "part", "item ord 4 part 1")


def test_an_area_row_without_its_union_share_is_refused():
    with pytest.raises(T.AccessTagsError, match="no union share"):
        T.frame([sec(100, ("reserve", "A", 300))], "part")


# ---- joined spans --------------------------------------------------------------------------------------------------

def test_every_connected_set_of_a_chain_is_a_span():
    """A chain 0-1-2 (marks between neighbours): the map can join 0+1, 1+2 or all three, never 0+2 around 1."""
    assert T.connected_subsets([0, 1, 2], [(0, 1), (1, 2)]) == [(0, 1), (0, 1, 2), (1, 2)]
    # a fork: part 0 meets 1 and 2 at one mark
    assert T.connected_subsets([0, 1, 2], [(0, 1), (0, 2)]) == [(0, 1), (0, 1, 2), (0, 2)]


def test_chains_follow_mergeNav_edges():
    """Same item, same grp and run, a shared mark; a mark reaching a tidal piece is dropped (`waterGroup`)."""
    parts = [(7, 0, 1, 0, 0), (7, 1, 1, 0, 0), (7, 2, 2, 0, 0), (7, 3, 1, 0, 0), (7, 4, 1, 0, 1), (7, 5, 1, 0, 0)]
    marks = [(7, 0, [1]), (7, 1, [2]), (7, 2, [3]), (7, 3, [4]), (7, 4, [5]), (7, 1, [3])]
    assert T.chains(parts, marks) == {7: [(0, 1), (0, 1, 3), (1, 3)]}
    with pytest.raises(T.AccessTagsError, match="names part"):
        T.chains(parts, [(7, 0, [9])])


def test_the_cap_is_per_chain_never_per_water():
    """18 joinable pieces of one water in two chains of 9 (another rule set between): listed; one chain of 17: refused."""
    two = [(1, i, 1 if i < 9 else 2, 0, 0) for i in range(18)]
    got = T.chains(two, [(1, i, [i + 1]) for i in range(17)])
    assert len(got[1]) == 2 * 36 and not any(8 in x and 9 in x for x in got[1])
    one = [(1, i, 1, 0, 0) for i in range(17)]
    with pytest.raises(T.AccessTagsError, match="a chain of 17 pieces"):
        T.chains(one, [(1, i, [i + 1]) for i in range(16)])


def test_a_bundle_before_t1357_is_refused_naming_the_rebuild():
    db = _bundle()
    db.execute("DROP TABLE section_land")
    with pytest.raises(T.AccessTagsError, match=r"built before T1357.*python -m pipeline.deliver bundle"):
        T.build(db)


# ---- a bundle, the file, the check ---------------------------------------------------------------------------------

def _bundle() -> sqlite3.Connection:
    from pipeline.deliver.bundle.access import SCHEMA
    db = sqlite3.connect(":memory:")
    db.executescript(SCHEMA + """
        CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT);
        CREATE TABLE item (ord INTEGER PRIMARY KEY, item_id TEXT, kind TEXT);
        CREATE TABLE item_section (ord INTEGER, sid INTEGER);
        CREATE TABLE part (ord INTEGER, part_ix INTEGER, grp INTEGER, run INTEGER, tidal INTEGER);
        CREATE TABLE part_section (ord INTEGER, sid INTEGER, part_ix INTEGER, m INTEGER);
        CREATE TABLE part_mark (ord INTEGER, down_part INTEGER, up_parts TEXT);
        INSERT INTO meta VALUES ('section_handles', 'abcdef0123456789');
        INSERT INTO item VALUES (0, 'gnis:1', 'stream'), (1, 'gnis:2', 'lake');
        INSERT INTO part VALUES (0, 0, 1, 0, 0), (0, 1, 1, 0, 0), (0, 2, 1, 0, 0), (1, 0, 0, 0, 0);
        INSERT INTO part_section VALUES (0, 10, 0, 100), (0, 11, 1, 300), (0, 12, 2, 600), (1, 20, 0, 50);
        INSERT INTO item_section VALUES (0, 10), (0, 11), (0, 12), (1, 20);
        INSERT INTO part_mark VALUES (0, 0, '[1]'), (0, 1, '[2]');
        INSERT INTO access_area VALUES (0, 'no_access', 'w', 'Coquitlam Watershed'), (1, 'reserve', 'c', 'Cowichan 1'),
                                       (2, 'private', 'parcel', '');
        INSERT INTO section_access VALUES (10, 1, 500), (11, 2, 100), (30, 2, 1000), (31, 0, 400);
        INSERT INTO section_no_access VALUES (31, 400);
        INSERT INTO section_land VALUES (10, 'reserve', 500), (11, 'private', 100), (30, 'private', 1000),
                                        (31, 'no_access', 400);
    """)
    return db


def _file(db) -> bytes:
    from pipeline.deliver import water_facts as WF
    return F.encode(db, handles="abcdef0123456789", items_digest=WF.items_digest(["gnis:1", "gnis:2"]))


def test_the_bundle_gives_every_part_every_span_and_the_unnamed_sections():
    t = T.build(_bundle())
    assert sorted(t.parts) == [(0, (0,)), (0, (0, 1)), (0, (0, 1, 2)), (0, (1,)), (0, (1, 2)), (0, (2,)), (1, (0,))]
    assert t.parts[(1, (0,))] == T.EMPTY and t.parts[(0, (2,))] == T.EMPTY
    # the joined span 1-3 of the water, by length: reserve 50/1000, private 30/1000
    assert t.parts[(0, (0, 1, 2))]["text"] == ("About 5% of this part is on Indigenous land (Cowichan 1). "
                                               "About 3% of this part is on private land.")
    assert t.parts[(0, (1, 2))]["text"] == "About 3% of this part is on private land."
    assert sorted(t.sections) == [30, 31]
    assert t.sections[31]["text"] == ("About 40% of this section is in Coquitlam Watershed. The public may not go there. "
                                      "A fishing licence does not change this.")


def test_the_file_round_trips_and_refuses_another_version():
    db = _bundle()
    b = _file(db)
    d = F.decode(b)
    t = T.build(db)
    assert {k: d["frames"][v] for k, v in d["parts"].items()} == t.parts
    assert {k: d["frames"][v] for k, v in d["sections"].items()} == t.sections
    assert d["frames"][0] == T.EMPTY and d["handles"] == "abcdef0123456789"
    with pytest.raises(F.AccessTagsFileError, match="not an access-tags/1"):
        F.decode(b[:4] + b"\x02" + b[5:])
    with pytest.raises(F.AccessTagsFileError, match="trailing"):
        F.decode(b + b"\x00")


def test_the_release_check_holds_and_catches_a_missing_span_and_a_changed_word(monkeypatch):
    db = _bundle()
    monkeypatch.setattr(C, "SHEET", {})
    assert C.problems(db, _file(db)) == []
    t = T.build(db)
    from pipeline.deliver import water_facts as WF
    dig = WF.items_digest(["gnis:1", "gnis:2"])
    # mutation: a span the map can join has no row
    parts = {k: v for k, v in t.parts.items() if k != (0, (1, 2))}
    got = C.problems(db, F.encode_tags(parts, t.sections, handles="abcdef0123456789", items_digest=dig))
    assert any(p.startswith("joinable spans with no row: 1") for p in got)
    # mutation: a word moved in one frame
    parts = dict(t.parts)
    parts[(0, (0,))] = {**parts[(0, (0,))], "text": parts[(0, (0,))]["text"].replace("About", "Roughly")}
    got = C.problems(db, F.encode_tags(parts, t.sections, handles="abcdef0123456789", items_digest=dig))
    assert any(p.startswith("part frames not the composer's: 1") for p in got)
    # mutation: a part touching land shipped bare
    parts = dict(t.parts)
    parts[(0, (1,))] = dict(T.EMPTY)
    got = C.problems(db, F.encode_tags(parts, t.sections, handles="abcdef0123456789", items_digest=dig))
    assert any(p.startswith("parts touching land with no tags") for p in got)


def test_the_check_stops_for_the_owner_when_a_count_moves_far_on_a_province_wide_release():
    """The sheet's counts are the province's: a bundle built from the whole book (every region's zone rules) whose
    counts move over 10% is stopped for the owner. A partial one (the mini release's two invented regions) is not
    compared, and its rows are still checked whole."""
    from pipeline.deliver.release.shards import REGIONS
    db = _bundle()
    db.execute("CREATE TABLE entry (entry_id TEXT PRIMARY KEY)")
    db.executemany("INSERT INTO entry VALUES (?)", [(f"z{r}:daily_quotas",) for r in ("1", "2")] + [("r1:a_river",)])
    assert not C.province_wide(db)
    assert C.problems(db, _file(db)) == []
    db.executemany("INSERT OR IGNORE INTO entry VALUES (?)", [(f"z{r}:daily_quotas",) for r in REGIONS])
    assert C.province_wide(db)
    got = C.problems(db, _file(db))
    assert any("the owner's sheet said 150" in p for p in got)
    # the completeness half holds on a partial release too: a part's row missing is caught either way
    db.execute("DELETE FROM entry WHERE entry_id LIKE 'z8:%'")
    t = T.build(db)
    from pipeline.deliver import water_facts as WF
    parts = {k: v for k, v in t.parts.items() if k != (1, (0,))}
    got = C.problems(db, F.encode_tags(parts, t.sections, handles="abcdef0123456789",
                                       items_digest=WF.items_digest(["gnis:1", "gnis:2"])))
    assert got == ["parts with no row: 1, e.g. [(1, (0,))]"]


# ---- the shared vectors -----------------------------------------------------------------------------------------------

def test_the_shared_vectors_are_the_composers():
    from pipeline.tools.emit import access_vectors as V
    assert V.main(["--check"]) == 0


def test_the_vectors_pin_the_sheet_waters_whole():
    """The five waters on the owner's sheet and the joined span, as Python writes them (proposals, owner 12-01)."""
    from pipeline.tools.emit import access_vectors as V
    got = {c["name"]: c["frame"]["text"] for c in json.loads(V.EXPECTED.read_text())["cases"]}
    assert got["coquitlam-part-4"] == ("All of this part is in Coquitlam Watershed. The public may not go there. "
                                       "A fishing licence does not change this.")
    assert got["tlell-part-2"] == ("All of this part is on Indigenous land (Haida Nation). "
                                   "About 2% of this part is on private land.")
    # every share sentence names its subject: never "About 13%" after a forest, read as 13% of the forest
    assert got["hand-span-3-pieces"] == ("About 25% of this part is in UBC Malcolm Knapp Research Forest. You need a "
                                         "permit to go there. About 13% of this part is on Indigenous land "
                                         "(Kakalatza 6). About 38% of this part is on private land.")
    assert got["celistown"] == "About 66% of this water is on private land."
    cases = {c["name"]: c for c in json.loads(V.INPUT.read_text())["cases"]}
    assert cases["cowichan-parts-1-2-joined"]["pieces"] == [0, 1]
    assert cases["hand-span-gap"]["pieces"] == [1, 3] and cases["hand-span-3-pieces"]["pieces"] == [0, 1, 2]


def test_the_vectors_export_the_span_lists():
    """The chains T1358 holds mergeNav's joins to: a fork's spans (a mark with several `up`; pieces 1 and 3 joined
    through it), a chain cut by a tidal piece and another rule set, and the per-chain cap."""
    from pipeline.tools.emit import access_vectors as V
    ch = {c["name"]: c for c in json.loads(V.EXPECTED.read_text())["chains"]}
    assert ch["hand-chain-fork"]["spans"] == [[0, 1], [0, 1, 2], [0, 1, 2, 3], [0, 1, 3], [0, 2], [1, 3]]
    assert ch["hand-chain-tidal-and-other-grp"]["spans"] == [[1, 2]]
    assert len(ch["hand-chain-two-chains-of-9"]["spans"]) == 72
    assert ch["hand-chain-over-the-cap"]["refused"].startswith("access tags: a chain of 17 pieces")
    assert len([c for c in ch if not c.startswith("hand-")]) > 0
