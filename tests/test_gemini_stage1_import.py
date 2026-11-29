# ruff: noqa: E501
"""Gemini Stage 1 enters only through the controlled import: sizes are split by what was measured (a museum mount is not the sheet), role claims without a
field source stay unverified, restricted licences and duplicates are stopped, nothing touches the fund, and the committed enrichment equals a fresh run."""
import json
from pathlib import Path

from tools.world.convert_gemini_stage1 import convert, measurements
from tools.world.import_collection import run

ROOT = Path(__file__).resolve().parents[1]
S1 = ROOT / "data/research/benoist/gemini-collector/stage1"


def test_museum_raw_dimensions_are_split_into_image_and_mount_never_sheet():
    raw = "Oeuvre - Hauteur 43.3 cm ; Oeuvre - Largeur 60 cm ; Montage - Hauteur 50.2 cm ; Montage - Largeur 70.2 cm"
    assert measurements(raw) == [("work", 433.0, 600.0), ("mount", 502.0, 702.0)]
    assert measurements("sheet Height: 12 in ; sheet Width: 9 in") == [] or measurements("sheet Height: 12 in ; sheet Width: 9 in")[0][0] == "sheet"


def test_stage1_import_numbers_and_rules(tmp_path):
    before = (ROOT / "book/gallery.json").read_bytes()
    recs = convert(S1)
    f = tmp_path / "flat.json"
    f.write_text(json.dumps({"records": recs}), encoding="utf-8")
    rep = run(f, tmp_path / "out")
    assert (ROOT / "book/gallery.json").read_bytes() == before
    enr = json.loads((tmp_path / "out/enrichment.json").read_text(encoding="utf-8"))
    q = json.loads((tmp_path / "out/quarantine.json").read_text(encoding="utf-8"))
    assert rep["enriched_works"] >= 60 and not rep["works_with_conflicting_claims"]
    assert not any("sheet" in (e.get("physical") or {}) for e in enr.values())  # Gemini's «sheetSizeMm» was the Montage: never imported as the sheet
    assert any("mount" in (e.get("physical") or {}) for e in enr.values()) and any("work" in (e.get("physical") or {}) for e in enr.values())
    flat = [x.split(":")[0] for r in q for x in r["reasons"]]
    assert flat.count("restricted_licence_nc_nd_or_reserved_needs_owner_decision") >= 9  # V&A «non-commercial scholarly research»
    assert "duplicate_of_fund" in flat and "no_open_licence_marker" in flat
    roles = [c for e in enr.values() for c in e.get("edition", [])]
    assert roles and all(c["needs_review"] and c["source_credibility"] == "unverified_field" for c in roles)  # roles have no field-level source


def test_committed_enrichment_is_reproducible_and_reaches_the_page_model_only_when_public():
    committed = json.loads((ROOT / "data/collection/enrichment.json").read_text(encoding="utf-8"))
    M = json.loads((ROOT / "book/sheet-model.json").read_text(encoding="utf-8"))["works"]
    for fid, e in committed.items():
        shown = M[fid]["physical"]["measurements"]
        assert len(shown) == sum(len(v) for v in (e.get("physical") or {}).values()), fid  # every institutional size is shown with its source
        # a publisher may be shown only when the museum's own record names it with that role; an unverified Gemini claim never reaches the page
        recorded = {c["name"] for c in M[fid]["work"]["creators"] if c["role"]}
        unverified = {c.get("publisher") for c in e.get("edition", []) if c["source_credibility"] == "unverified_field" and c.get("publisher")}
        assert set(M[fid]["edition"]["publishers"]) <= recorded | {c["publisher"] for c in e.get("edition", []) if c["source_credibility"] != "unverified_field" and c.get("publisher")}, fid
        assert not ((unverified & set(M[fid]["edition"]["publishers"])) - recorded), fid


def test_deferred_resolution_is_a_review_table_that_changes_nothing():
    d = json.loads((ROOT / "data/collection/deferred-resolution.json").read_text(encoding="utf-8"))
    assert len(d["deferred"]) == 43 and len(d["corrections"]) == 6
    assert d["verdict_counts"]["CONFIRMED_PHILIPPE_BENOIST"] == 23 and d["verdict_counts"]["CONFIRMED_FELIX_BENOIST"] == 5
    assert all(x["suggested_next_step"] for x in d["deferred"])


def test_paris_musees_size_labels_are_not_over_read():
    """Oeuvre = the museum's work measurement (image or sheet not stated); Montage = mount; Feuille = sheet; Trait carré = image frame."""
    assert measurements("Oeuvre - Hauteur 43.3 cm ; Oeuvre - Largeur 60 cm") == [("work", 433.0, 600.0)]
    assert measurements("Montage - Hauteur 50.2 cm ; Montage - Largeur 70.2 cm") == [("mount", 502.0, 702.0)]
    assert measurements("Feuille - Hauteur 30 cm ; Feuille - Largeur 20 cm") == [("sheet", 300.0, 200.0)]
    assert measurements("Trait carré - Hauteur 25 cm ; Trait carré - Largeur 18 cm") == [("image", 250.0, 180.0)]
