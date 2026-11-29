# ruff: noqa: E501
"""Time machine, lost spaces and album library: every reference resolves, honesty rules hold."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BOOK = ROOT / "book"


def jl(p):
    return json.loads((BOOK / p).read_text(encoding="utf-8"))


def test_time_sites_have_real_files_a_historic_era_and_sourced_coordinates():
    T = jl("time.json")["sites"]
    assert len(T) >= 20
    for s in T:
        assert any(e["kind"] == "then" for e in s["eras"]), s["id"]
        for e in s["eras"]:
            assert (BOOK / e["img"]).exists(), (s["id"], e["img"])
        if s["geo"]:
            assert s["geo"]["source"].startswith("https://nominatim.openstreetmap.org/"), s["id"]
            assert -90 < s["geo"]["lat"] < 90 and -180 < s["geo"]["lon"] < 180
    paris = [s for s in T if s["city"] == "Париж" and s["geo"]]
    assert all(48.8 < s["geo"]["lat"] < 48.9 and 2.25 < s["geo"]["lon"] < 2.4 for s in paris)  # a wrong namesake would fall outside


def test_lost_spaces_use_only_fund_works_and_state_what_is_missing():
    fund = {w["id"] for w in jl("gallery.json")["works"]}
    inside = {b["id"] for b in jl("inside.json")["buildings"]}
    for s in jl("lost.json")["spaces"]:
        if s["kind"] == "works":
            assert len(s["ids"]) >= 5 and set(s["ids"]) <= fund, s["id"]
            assert s["missing"], s["id"]
        else:
            assert s["dossier"] in inside, s["id"]


def test_album_shelf_orders_and_publisher_honesty():
    idx = jl("albums/index.json")["albums"]
    assert {a["id"] for a in idx} == {"paris-dans-sa-splendeur", "jersey"}
    J = jl("albums/jersey.json")
    assert [p["n"] for p in J["plates"]] == list(range(1, 21)) and not J["coverage"]["plates_missing"]
    assert "не указан" in J["publisher"] and "не указан" in J["years"] and not J["covers"]
    fund = {w["id"] for w in jl("gallery.json")["works"]}
    assert all(p["fund"] in fund and (BOOK / p["image"]).exists() for p in J["plates"])
