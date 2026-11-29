# ruff: noqa: E501
"""Museum standard: people not surnames, roles and status on every Benoist and master work, routes made only of fund works."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BOOK = ROOT / "book"


def fund():
    return {w["id"]: w for w in json.loads((BOOK / "gallery.json").read_text(encoding="utf-8"))["works"]}


def test_benoist_people_are_separate_and_guillaume_philippe_has_no_collection():
    A = json.loads((BOOK / "authors.json").read_text(encoding="utf-8"))
    keys = {p["key"]: p for p in A["people"]}
    assert keys["philippe-benoist"]["n"] > 50 and keys["felix-benoist"]["n"] > 30
    assert not set(keys["philippe-benoist"]["ids"]) & set(keys["felix-benoist"]["ids"])
    assert not any("guillaume" in k for k in keys)
    g = fund()
    for i in A["other_person_works"]:
        assert not any(i in p["ids"] for p in A["people"]), i
        assert "другое лицо" in g[i]["a"] or "Guillaume" in g[i]["a"]
    assert sum(p["n"] for p in A["people"] if p["key"].startswith(("philippe", "felix", "benoist"))) == len([w for w in g.values() if w["set"] == "benoist" and w["at"]["bn"] in ("philippe", "felix", "both", "unspecified")])


def test_every_benoist_and_master_work_states_status_roles_and_digital_copy():
    for w in fund().values():
        if w["set"] == "benoist" or w["id"].startswith("ms-"):
            at = w["at"]
            assert at["st"] in {"museum", "commons"} and at["roles"] and at["dig"], w["id"]
            if w["id"].startswith("gm-"):
                assert at["st"] == ("commons" if w["m"].startswith("Wikimedia") else "museum") and w["d"] is None, w["id"]  # package years are not print dates


def test_drawing_and_lithography_roles_are_split_and_flag_work_after_another_artist():
    w = fund()["bs-os-labw-freiburg-2"]
    roles = dict((r, n) for n, r in w["at"]["roles"])
    assert "литограф" in roles and "рисовальщик" in roles and w["at"]["after"] and w["at"]["bn"] == "philippe"


def test_journeys_consist_of_real_fund_works_with_sources():
    g = fund()
    R = json.loads((BOOK / "journeys.json").read_text(encoding="utf-8"))["routes"]
    assert len(R) == 5
    for r in R:
        assert len(r["stops"]) >= 8, r["id"]
        for s in r["stops"]:
            assert s["id"] in g and g[s["id"]]["u"].startswith("https://"), (r["id"], s["id"])


def test_masters_rights_come_from_the_holders_flag():
    for w in fund().values():
        if w["id"].startswith("ms-"):
            r = w["r"].lower()
            assert any(k in r for k in ("public domain", "cc0", "нет известных ограничений")), (w["id"], w["r"])
