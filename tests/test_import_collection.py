# ruff: noqa: E501
"""The controlled import: each kind of bad record is stopped for its own reason; clean ones pass; the fund is never edited; the four entities stay apart."""
import json
from pathlib import Path

from tools.world.import_collection import parse_dims, run

ROOT = Path(__file__).resolve().parents[1]
FIX = ROOT / "tests/fixtures/collection/gemini-sample.json"


def test_each_bad_record_is_quarantined_for_its_reason_and_clean_ones_pass(tmp_path):
    before = (ROOT / "book/gallery.json").read_bytes()
    rep = run(FIX, tmp_path)
    assert (ROOT / "book/gallery.json").read_bytes() == before  # the fund is not touched by an import
    q = {r["record"].get("source_url", ""): r["reasons"] for r in json.loads((tmp_path / "quarantine.json").read_text(encoding="utf-8"))}
    flat = [x.split(":")[0] for v in q.values() for x in v]
    for need in ("no_https_source_url", "dimensions_implausible", "dimension_basis_missing_sheet_image_or_plate", "date_outside_1830_1905_or_unparsed", "other_person_guillaume_philippe_benoist",
                 "benoist_surname_without_first_name", "no_open_licence_marker", "duplicate_in_archive"):
        assert need in flat, need
    enr = json.loads((tmp_path / "enrichment.json").read_text(encoding="utf-8"))
    p = enr["bs-parismusees-320292157"]["physical"]
    assert (p["height_mm"], p["width_mm"], p["measured"]) == (245.0, 320.0, "sheet") and p["source_url"].startswith("https://")  # 24,5 x 32 cm normalised to mm, size tied to the SHEET
    assert enr["bs-parismusees-320292157"]["state"]["label"] == "avant la lettre"  # the impression state is its own slot
    assert rep["candidates_clean"] == 1 and rep["enriched_works"] == 1


def test_dimension_parsing_units_and_limits():
    assert parse_dims({"dimensions": "24,5 × 32 cm"}) == (245.0, 320.0, None)
    assert parse_dims({"dimensions": "10 x 12.5 in"})[:2] == (254.0, 317.5)
    assert parse_dims({"height_mm": 30, "width_mm": 300})[2] == "dimensions_implausible"
    assert parse_dims({"dimensions": "grand format"})[2] == "dimensions_unparsed"


def test_sheet_model_keeps_copy_work_edition_state_physical_apart_and_unknown_is_null():
    M = json.loads((ROOT / "book/sheet-model.json").read_text(encoding="utf-8"))["works"]
    G = {w["id"] for w in json.loads((ROOT / "book/gallery.json").read_text(encoding="utf-8"))["works"] if w["set"] == "benoist"}
    assert set(M) == G
    for e in M.values():
        assert set(e) >= {"copy", "work", "edition", "state", "physical", "refs"}
        assert e["copy"]["record_url"].startswith("https://") and e["copy"]["holder"]
        if not e["physical"]["source_url"]:
            assert e["physical"]["height_mm"] is None and e["physical"]["measured"] is None  # a size never appears without its source
        if not e["state"]["basis"]:
            assert e["state"]["label"] is None  # an impression state is never guessed
