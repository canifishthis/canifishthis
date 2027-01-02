"""(T1649) FISS falls and dams that stand on a side creek, and that the 100 m snap gives to the river it joins.

A FISS point near a creek's mouth can lie nearer to the line of the big river than to the creek's own, so the Facts page of
the Fraser listed Seton Dam. Each point here was checked by hand against the Province's stream code, its survey and the
drop of both streams (`tickets/T1649-files/obstacles-on-wrong-stream.csv`, one reason a row), and the owner had them taken
out (2027-01-02, the findings page: "Yes, fix it"), with the Fraser's dam at km 11.2, which its record calls Crescent
Slough. `barriers.read_obstacles` leaves them out of the facts, after the
dedupe. They are not moved to their own stream. The marks on the map are another reader (`deliver.tiles.obstacles`) and
stay: they stand at the surveyed place, which is right.

A POINT IS NAMED BY ITS KIND AND PLACE, NEVER BY ITS FISS NUMBER: the Province numbers the points again with a new
download (the file of January 2027 has most of them one higher than the file of December 2026).

Read by the facts stage alone. It is code and not a curated file because a new field in `common/curated.py` would run
the reach and the tiles again, which this does not touch.
"""
from __future__ import annotations

import math
from typing import Iterable, List, NamedTuple, Tuple

#: a source point this close to a row's place, of its kind, is that row's point
LISTED_PLACE_M = 1.0


class WrongRiver(NamedTuple):
    river: str                    # the water the snap gives it to
    kind: str                     # falls | dam
    x: float                      # the surveyed place, EPSG:3005
    y: float
    stands_on: str                # where it really is
    sure: str                     # sure | likely (the check of 2026-12-22)


ROWS: Tuple[WrongRiver, ...] = (
    WrongRiver("Alouette River", "dam", 1250906.2, 474423.8, "unnamed Alouette tributary", "sure"),
    WrongRiver("Babine River", "falls", 900406.4, 1191290.8, "unnamed creek 480-032300", "sure"),
    WrongRiver("Blackcomb Creek", "dam", 1218753.4, 572242.2, "unnamed Lost Lake tributary", "sure"),
    WrongRiver("Bluebell Creek", "falls", 885948.9, 626520.4, "Quatse River", "likely"),
    WrongRiver("Borland Creek", "dam", 1277650.9, 797260.3, "Valley Creek", "sure"),
    WrongRiver("Bugaboo Creek", "falls", 1669008.5, 695476.1, "Driftwood Creek", "sure"),
    WrongRiver("Bulkley River", "falls", 966311.4, 1050864.3, "Aitken Creek", "sure"),
    WrongRiver("Bulkley River", "dam", 966311.4, 1050864.3, "Aitken Creek", "sure"),
    WrongRiver("Canyon Creek", "falls", 948113.1, 1085383.9, "unnamed creek 460-325400-73900", "likely"),
    WrongRiver("Caycuse River", "falls", 1108291.4, 421716.6, "Seven Mile Creek", "sure"),
    WrongRiver("Cedar River", "falls", 817890.7, 1109433.3, "unnamed creek 430-513000-33700", "sure"),
    WrongRiver("Champion Creek", "falls", 1608793.1, 504046.3, "unnamed Champion Creek tributary", "likely"),
    WrongRiver("Charleston Creek", "falls", 959611.6, 1176997.3, "unnamed Charleston Creek tributary", "likely"),
    WrongRiver("Chilliwack Creek", "dam", 1293831.1, 467679.4, "Luckakuck Creek", "sure"),
    WrongRiver("Clearwater River", "falls", 1411512.8, 764607.6, "Spahats Creek", "sure"),
    WrongRiver("Clore River", "falls", 874338.1, 1025300.6, "unnamed creek 440-256900-46400", "sure"),
    WrongRiver("Coldwater River", "dam", 1365010.1, 556338.4, "Voght Creek", "sure"),
    WrongRiver("Cranberry River", "falls", 825853.8, 1173991.0, "unnamed creek 530-076400", "sure"),
    WrongRiver("Culliton Creek", "falls", 1203870.9, 544452.5, "Conroy Creek", "likely"),
    WrongRiver("Devil Creek", "falls", 741834.7, 1351011.7, "unnamed Devil Creek tributary", "likely"),
    WrongRiver("Doris Creek", "falls", 889384.8, 746449.4, "unnamed creek 910-151500-16600", "likely"),
    WrongRiver("Driftwood Creek", "falls", 933719.2, 1092013.6, "unnamed Morice River tributary near Houston", "sure"),
    WrongRiver("Dunsmuir Creek", "falls", 1128030.7, 448451.6, "unnamed creek 920-384400-40200-39800-4760", "likely"),
    WrongRiver("Eneas Creek", "dam", 1446538.1, 542216.5, "Finlay Creek", "likely"),
    WrongRiver("Fraser River", "dam", 1213949.0, 458700.7, "Crescent Slough", "sure"),
    WrongRiver("Fraser River", "dam", 1287527.9, 637907.6, "Seton River", "sure"),
    WrongRiver("Gaylard Creek", "falls", 1233461.9, 1229140.0, "Gething Creek", "likely"),
    WrongRiver("Glacis Creek", "falls", 917198.2, 1056880.4, "unnamed creek 460-422700-35700-54900-0320-6540", "sure"),
    WrongRiver("Glendale Creek", "falls", 1019480.6, 626264.9, "Tom Browne Creek", "sure"),
    WrongRiver("Green Creek", "falls", 1118507.7, 449998.8, "Fleece Creek", "likely"),
    WrongRiver("Gullwing Creek", "falls", 1040594.5, 1056418.6, "unnamed creek 480-953800-21600", "sure"),
    WrongRiver("Halfway River", "falls", 1207100.4, 1319317.8, "unnamed Graham River tributary", "likely"),
    WrongRiver("Hope Slough", "dam", 1304353.3, 470640.1, "Dunville Creek", "sure"),
    WrongRiver("Jeune Creek", "falls", 900155.9, 602710.6, "Marble River", "sure"),
    WrongRiver("Jordan River", "falls", 1541287.3, 698384.0, "Kirkup Creek", "likely"),
    WrongRiver("Keogh River", "dam", 913926.3, 614205.2, "unnamed Keogh River tributary", "likely"),
    WrongRiver("Kettle River", "dam", 1532227.1, 585732.9, "Mcintyre Creek", "sure"),
    WrongRiver("Koksilah River", "falls", 1155131.2, 413086.5, "unnamed creek 920-257700-02300-91600", "sure"),
    WrongRiver("Koksilah River", "falls", 1157538.5, 406540.9, "unnamed creek 920-257700-02300-73400", "sure"),
    WrongRiver("Ksi Gingolx", "falls", 761970.5, 1134372.8, "unnamed creek 500-002500-59400", "likely"),
    WrongRiver("Ksi Gingolx", "falls", 762059.3, 1134347.0, "unnamed creek 500-002500-59400", "likely"),
    WrongRiver("Ksi Gingolx", "falls", 762061.9, 1135400.0, "unnamed creek 500-002500-62100", "sure"),
    WrongRiver("Ksi Gingolx", "falls", 772664.2, 1140288.4, "unnamed creek 500-002500-95500", "sure"),
    WrongRiver("Maud Creek", "falls", 1280246.3, 864128.6, "unnamed creek 160-440100-59400", "sure"),
    WrongRiver("Mission Creek", "dam", 1491979.4, 562651.1, "Joe Rich Creek", "sure"),
    WrongRiver("Murray River", "falls", 1311560.8, 1089664.2, "unnamed Murray River tributary", "likely"),
    WrongRiver("Namu River", "falls", 876942.2, 765895.2, "unnamed creek 910-216500-53900", "likely"),
    WrongRiver("Narcosli Creek", "falls", 1222346.5, 838749.0, "Ramsey Creek", "likely"),
    WrongRiver("Nicomekl River", "dam", 1232980.3, 455549.2, "Elgin Creek", "sure"),
    WrongRiver("Paw Creek", "falls", 807472.2, 1212422.0, "unnamed creek 500-397500-50700", "sure"),
    WrongRiver("Pemberton Creek", "dam", 1227877.0, 593913.9, "unnamed Pemberton Creek tributary", "likely"),
    WrongRiver("Quesnel River", "falls", 1247171.6, 888591.6, "Deacon Creek", "sure"),
    WrongRiver("Saar Creek", "dam", 1279026.2, 453253.8, "Arnold Slough", "sure"),
    WrongRiver("Salmon River", "dam", 1201648.8, 1033501.8, "Merton Creek", "sure"),
    WrongRiver("Sandcut Creek", "falls", 1147357.6, 379584.9, "Rockbottom Creek", "likely"),
    WrongRiver("Shedin Creek", "falls", 892825.4, 1224236.0, "unnamed creek 480-027800-85134", "sure"),
    WrongRiver("Skeena River", "falls", 878149.0, 1229080.6, "Guish Creek", "sure"),
    WrongRiver("Skeena River", "falls", 882260.6, 1217764.0, "unnamed creek 400-614500", "sure"),
    WrongRiver("Slim Creek", "falls", 1310244.0, 980032.0, "Everett Creek", "sure"),
    WrongRiver("Squamish River", "falls", 1188368.0, 568363.4, "unnamed side creek (Shop Creek restoration)", "sure"),
    WrongRiver("Sumas Lake Canal", "dam", 1283959.5, 457177.3, "Stewart Slough", "sure"),
    WrongRiver("Sumas River", "dam", 1284058.7, 463257.4, "Sumas Lake Canal", "sure"),
    WrongRiver("Sutherland River", "falls", 1059439.3, 1051409.4, "Shass Creek", "sure"),
    WrongRiver("Sutton Creek", "falls", 1130451.7, 423616.2, "unnamed creek 920-257700-70100-27700", "sure"),
    WrongRiver("Thautil River", "falls", 912651.5, 1035682.0, "unnamed creek 460-600600-50800-44600", "sure"),
    WrongRiver("Tillicum Creek", "falls", 1627511.4, 491414.6, "unnamed creek 330-078800-72600", "likely"),
    WrongRiver("Trail Creek", "falls", 1600857.8, 486175.5, "Tiger Creek", "likely"),
)


def leave_out(obstacles: List[dict], rows: Iterable[WrongRiver]) -> List[dict]:
    """`obstacles` (the deduped FISS records, each with `type`, `x`, `y`) without the points of `rows`. A row that names
    no point of the source is refused: the source moved it or took it away, and the row has to be read again."""
    out = list(obstacles)
    for r in rows:
        kept = [o for o in out if o["type"] != r.kind or math.hypot(o["x"] - r.x, o["y"] - r.y) > LISTED_PLACE_M]
        if len(kept) == len(out):
            raise ValueError(f"water facts: no FISS {r.kind} within {LISTED_PLACE_M:g} m of ({r.x}, {r.y}), the one listed for "
                             f"{r.river} that stands on {r.stands_on}: check it again and mend its row in "
                             "pipeline/atlas/water_facts/wrong_river.py")
        out = kept
    return out


__all__ = ["ROWS", "LISTED_PLACE_M", "WrongRiver", "leave_out"]
