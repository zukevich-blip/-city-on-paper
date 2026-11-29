# ruff: noqa: E501
"""The controlled import: each kind of bad record is stopped for its own reason; clean ones pass as CLAIMS; the fund is never edited; the four entities stay apart;
ZIPs are read safely; restricted licences, wrong copies, conflicting sources and unverified sources are handled without silent overwriting."""
import json
import zipfile
from pathlib import Path

import pytest

from tools.world.build_sheet_model import enrich
from tools.world.import_collection import parse_dims, read_zip, run, url_format_ok

ROOT = Path(__file__).resolve().parents[1]
G = {w["id"]: w for w in json.loads((ROOT / "book/gallery.json").read_text(encoding="utf-8"))["works"]}
A, B = G["bs-parismusees-320292157"], G["bs-parismusees-320290399"]


def copy_of(w):
    return {"fund_id": w["id"], "accession": w["n"], "record_url": w["u"], "holder": w["m"]}


def rec(w=A, **kw):
    return {**copy_of(w), "source_url": "https://www.parismuseescollections.paris.fr/fr/x", "source_name": "Paris Musées", **kw}


def go(tmp_path, records, name="in.json"):
    f = tmp_path / name
    f.write_text(json.dumps({"records": records}), encoding="utf-8")
    rep = run(f, tmp_path / "out")
    return rep, json.loads((tmp_path / "out/enrichment.json").read_text(encoding="utf-8")), json.loads((tmp_path / "out/quarantine.json").read_text(encoding="utf-8"))


def reasons(q):
    return [x.split(":")[0] for r in q for x in r["reasons"]]


def test_clean_record_is_accepted_as_a_claim_tied_to_what_was_measured_and_the_fund_is_untouched(tmp_path):
    before = (ROOT / "book/gallery.json").read_bytes()
    rep, enr, q = go(tmp_path, [rec(dimensions="24,5 x 32 cm", dimension_basis="sheet", state="avant la lettre", date="1858")])
    assert (ROOT / "book/gallery.json").read_bytes() == before and not q and rep["enriched_works"] == 1
    e = enr[A["id"]]
    assert (e["physical"]["sheet"][0]["height_mm"], e["physical"]["sheet"][0]["width_mm"]) == (245.0, 320.0)
    assert e["state"][0]["label"] == "avant la lettre" and e["work"]["date"][0]["value"] == "1858" and e["conflicts"] == []


@pytest.mark.parametrize("bad,need", [
    ({"source_url": "http://example.org/a"}, "source_url_format_invalid"),
    ({"height_mm": 5, "width_mm": 4000, "dimension_basis": "image"}, "dimensions_implausible"),
    ({"height_mm": 250, "width_mm": 330}, "dimension_basis_missing_sheet_image_or_plate"),
    ({"date": "1470"}, "date_outside_1830_1905_or_unparsed"),
    ({"rights": "CC BY-NC 4.0"}, "restricted_licence_nc_nd_or_reserved_needs_owner_decision"),
    ({"rights": "CC BY-ND 4.0"}, "restricted_licence_nc_nd_or_reserved_needs_owner_decision"),
    ({"rights": "© all rights reserved"}, "restricted_licence_nc_nd_or_reserved_needs_owner_decision"),
    ({"artist": "Guillaume Philippe Benoist"}, "other_person_guillaume_philippe_benoist"),
])
def test_each_bad_record_is_quarantined_for_its_reason(tmp_path, bad, need):
    _, enr, q = go(tmp_path, [rec(**bad)])
    assert need in reasons(q) and A["id"] not in enr


def test_fund_id_must_match_the_museum_copy(tmp_path):
    wrong = rec(accession="node 999")
    nothing = {"fund_id": A["id"], "source_url": "https://www.loc.gov/x", "source_name": "LoC", "height_mm": 245, "width_mm": 320, "dimension_basis": "sheet"}
    other_holder = rec(holder="Rijksmuseum")
    _, enr, q = go(tmp_path, [wrong, nothing, other_holder])
    flat = [x for r in q for x in r["reasons"]]
    assert "fund_id_copy_mismatch:accession" in flat and "fund_id_copy_not_confirmed_no_accession_record_url_or_holder" in flat and "fund_id_copy_mismatch:holder" in flat and not enr


def test_several_sources_and_conflicts_are_kept_not_overwritten(tmp_path):
    _, enr, q = go(tmp_path, [rec(height_mm=245, width_mm=320, dimension_basis="sheet"),
                              rec(height_mm=300, width_mm=400, dimension_basis="sheet", source_url="https://gallica.bnf.fr/y", source_name="BnF"),
                              rec(height_mm=270, width_mm=200, dimension_basis="image", source_url="https://www.loc.gov/z", source_name="LoC"),
                              rec(state="avant la lettre"), rec(state="avec la lettre", source_url="https://www.loc.gov/z", source_name="LoC")])
    e = enr[A["id"]]
    assert not q and len(e["physical"]["sheet"]) == 2 and len(e["physical"]["image"]) == 1  # both sheet claims and the image size kept
    assert "physical:sheet" in e["conflicts"] and "physical:image" not in e["conflicts"] and "state" in e["conflicts"]
    m = {"physical": {"height_mm": None, "width_mm": None, "measured": None, "basis": None, "source_url": None, "measurements": [], "conflict": []}, "state": {"label": None, "basis": None, "claims": [], "conflict": False},
         "edition": {"publishers": [], "printers": [], "issue": None, "basis": None, "claims": [], "conflict": False}, "work": {"series": None, "plate_no": None, "date_text": None}, "refs": []}
    enrich(m, e)
    assert m["physical"]["height_mm"] is None and len(m["physical"]["measurements"]) == 3 and m["physical"]["conflict"] == ["sheet"]  # a conflict leaves the slot empty and shows every claim
    assert m["state"]["label"] is None and m["state"]["conflict"] and len(m["state"]["claims"]) == 2


def test_url_format_and_source_credibility_are_separate(tmp_path):
    assert url_format_ok("https://example.org/a") and not url_format_ok("http://example.org/a") and not url_format_ok("https://user@example.org/a") and not url_format_ok("https://nodot/a")
    _, enr, q = go(tmp_path, [rec(height_mm=245, width_mm=320, dimension_basis="sheet", source_url="https://some-blog.example/x", source_name="a blog"),
                              rec(w=B, height_mm=250, width_mm=330, dimension_basis="sheet", source_url="https://www.invaluable.com/lot/1", source_name="auction")])
    assert not q  # the URL is well-formed, so both are kept ...
    for fid in (A["id"], B["id"]):
        c = enr[fid]["physical"]["sheet"][0]
        assert c["needs_review"] and c["source_credibility"] in ("unknown", "dealer")
        m = {"physical": {"height_mm": None, "width_mm": None, "measured": None, "basis": None, "source_url": None, "measurements": [], "conflict": []}, "state": {"label": None, "basis": None, "claims": [], "conflict": False},
             "edition": {"publishers": [], "printers": [], "issue": None, "basis": None, "claims": [], "conflict": False}, "work": {}, "refs": []}
        enrich(m, enr[fid])
        assert m["physical"]["measurements"] == [] and m["physical"]["height_mm"] is None  # ... but neither reaches the public model before a person reviews the source


def test_dimension_parsing_units_and_limits():
    assert parse_dims({"dimensions": "24,5 × 32 cm"}) == (245.0, 320.0, None)
    assert parse_dims({"dimensions": "10 x 12.5 in"})[:2] == (254.0, 317.5)
    assert parse_dims({"height_mm": 30, "width_mm": 300})[2] == "dimensions_implausible"
    assert parse_dims({"dimensions": "grand format"})[2] == "dimensions_unparsed"


def mkzip(path, members, **kw):
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        for n, d in members:
            z.writestr(n, d)
    return path


def test_zip_is_read_in_memory_and_unsafe_archives_are_refused(tmp_path):
    ok = mkzip(tmp_path / "ok.zip", [("data/a.json", json.dumps({"records": [rec(height_mm=245, width_mm=320, dimension_basis="sheet")]})), ("readme.txt", "x")])
    rep = run(ok, tmp_path / "out")
    assert rep["enriched_works"] == 1 and not list(tmp_path.glob("data")) and not (tmp_path / "readme.txt").exists()  # nothing was extracted to disk
    for name in ("../evil.json", "/abs/evil.json", "a\\b.json", "C:/evil.json"):
        with pytest.raises(ValueError, match="zip_unsafe_member_name"):
            read_zip(mkzip(tmp_path / "bad.zip", [(name, "[]")]))
    with pytest.raises(ValueError, match="zip_member_too_large_or_bomb"):
        read_zip(mkzip(tmp_path / "bomb.zip", [("b.json", " " * 5_000_000)]))  # ratio far above 100
    with pytest.raises(ValueError, match="zip_too_many_members"):
        read_zip(mkzip(tmp_path / "many.zip", [(f"f{i}.json", "[]") for i in range(201)]))
    link = tmp_path / "link.zip"
    with zipfile.ZipFile(link, "w") as z:
        zi = zipfile.ZipInfo("l.json")
        zi.external_attr = 0o120777 << 16
        z.writestr(zi, "target")
    with pytest.raises(ValueError, match="zip_symlink_member"):
        read_zip(link)


def test_sheet_model_keeps_copy_work_edition_state_physical_apart_and_unknown_is_null():
    M = json.loads((ROOT / "book/sheet-model.json").read_text(encoding="utf-8"))["works"]
    assert set(M) == {w for w, x in G.items() if x["set"] == "benoist"}
    for e in M.values():
        assert set(e) >= {"copy", "work", "edition", "state", "physical", "refs"}
        assert e["copy"]["record_url"].startswith("https://") and e["copy"]["holder"]
        if not e["physical"]["source_url"]:
            assert e["physical"]["height_mm"] is None and e["physical"]["measured"] is None
        if not e["state"]["basis"]:
            assert e["state"]["label"] is None
