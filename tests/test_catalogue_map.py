# ruff: noqa: E501
"""v1.3: the correspondence table points at existing ids, never replaces them, and keeps the package's defects visible."""
import json
from pathlib import Path

from tools.world.build_catalogue_routes import routes

ROOT = Path(__file__).resolve().parents[1]
M = json.loads((ROOT / "book/catalogue/id-map.json").read_text(encoding="utf-8"))
G = {w["id"] for w in json.loads((ROOT / "book/gallery.json").read_text(encoding="utf-8"))["works"]}


def test_every_target_is_an_existing_id():
    for cid, rec in M["works"].items():
        for fid in rec["fund"]:
            assert fid in G, (cid, fid)
        if rec["library"]:
            a, k = rec["library"]["album"], rec["library"]["key"]
            lib = json.loads((ROOT / f"book/library/{a}.json").read_text(encoding="utf-8"))
            assert any(p["k"] == k for p in lib["plates"]), (cid, a, k)
            assert rec["library"]["lib_id"] == f"lib:{a}:{k}"


def test_fund_is_not_renumbered_and_shared_ids_are_the_known_double_listings():
    assert G
    several = {k: v for k, v in M["reverse"].items() if len(v) > 1}
    assert set(several) == {"gm-gc-benoist-27559230", "gm-gc-benoist-81548800"}  # Jersey 20 listed in Bretagne; Pleyben file listed twice


def test_gaps_are_not_works_and_albums_are_covered():
    assert not any(c.startswith("BEN-JRS-PL-2") and int(c.rsplit("-", 1)[1]) >= 21 for c in M["works"])
    assert M["counts"]["canonical_works"] == len(M["works"])
    assert M["counts"]["matched"] == sum(row["status"] == "matched" for row in M["works"].values())
    assert M["counts"]["catalogue_only"] == len(M["works"]) - M["counts"]["matched"]
    assert all(M["works"][f"BEN-PDS-PL-{n:03d}"]["library"] for n in range(1, 101) if f"BEN-PDS-PL-{n:03d}" in M["works"])


def test_package_defects_found_by_the_review_are_listed_not_hidden():
    q = M["quality"]
    assert len(q["duplicate_digital_sources"]) == 6 and len(q["works_without_direct_image_url"]) == 68
    assert len(q["specimens_without_iiif_or_highres"]) == 19 and len(q["specimens_without_licence"]) == 8
    assert len(q["stone_reuse_edges"]) == 6 and all(e["typed_as"] == "stone_reuse_hypothesis" and e["status"] == "unconfirmed" for e in q["stone_reuse_edges"])
    c = q["classification_corrections"]
    assert len(c) == 1 and c[0]["proposed"] == "original_drawing" and c[0]["status"].startswith("proposed")


def test_every_unmatched_work_says_why_and_the_reasons_are_known():
    allowed = {"original_drawing_not_in_fund", "edition_or_stone_variant_not_a_separate_sheet", "museum_item_not_in_fund_licence_or_rights_unverified",
               "commons_file_not_in_fund_needs_licence_and_author_check", "museum_specimen_not_in_fund", "no_digital_copy_in_fund"}
    for cid, r in M["works"].items():
        assert (r["status"] == "catalogue_only") == bool(r["why_not_matched"]), cid
        assert r["why_not_matched"] is None or r["why_not_matched"] in allowed
    assert M["works"]["BEN-PDS-PL-060bis"]["library"]["key"] == "60 bis" and M["works"]["BEN-PDS-MAP-071"]["library"]["key"] == "71"


E = json.loads((ROOT / "book/catalogue/entities.json").read_text(encoding="utf-8"))


def test_entities_are_kept_apart_and_consistent():
    works, stones, drawings, ed, spec = E["works"], E["stones"], E["drawings"], E["editions"], E["specimens"]
    assert set(M["works"]) <= set(works) | set(drawings) | set(stones)
    assert not set(works) & set(drawings) and not set(works) & set(stones)
    assert {"BEN-PDS-PL-065-STONE-A-MATHIEU", "BEN-PDS-PL-065-STONE-B-BACHELIER"} == set(stones)
    assert stones["BEN-PDS-PL-065-STONE-B-BACHELIER"]["status"] == "read_by_us_on_heidelberg_scan" and stones["BEN-PDS-PL-065-STONE-A-MATHIEU"]["status"].startswith("package_claim")
    assert sum(len(e["appearances"]) for e in ed.values()) == 294
    for e in ed.values():
        for ap in e["appearances"]:
            assert ap["work"] in works or ap["work"] in drawings, ap
    for sid, s in spec.items():
        assert (s["of_work"] in works or s["of_work"] in drawings) != bool(s["of_stone"] and s["of_stone"] in stones), sid
    assert len(E["stone_reuse_hypotheses"]) == 6 and all(h["status"] == "unconfirmed" for h in E["stone_reuse_hypotheses"])
    assert not any(k.startswith("BEN-JRS-PL-2") and int(k.rsplit("-", 1)[1]) >= 21 for k in works)


def test_editorial_layers_and_routes():
    catalogue = ROOT / "book/catalogue"
    aliases = json.loads((catalogue / "aliases.json").read_text())["aliases"]
    reviews = json.loads((catalogue / "reviews.json").read_text())["reviews"]
    assert set(aliases) >= set(M["works"])
    assert all(key.startswith("cat:") for key in aliases.values())
    assert json.loads((catalogue / "sheet-routes.json").read_text()) == routes()
    assert {"subjects", "date", "basis", "sources", "supersedes"} <= set.intersection(*(set(r) for r in reviews))
    assert [{aliases[w] for w in duplicate["works"]} for duplicate in M["quality"]["duplicate_digital_sources"]] == [
        set(review["subjects"]) for review in reviews
    ]
    correction, = (review for review in reviews if review["canonical"])
    assert correction["canonical"] == aliases["BEN-BC-DRAW-ROCHE-AUX-FEES"]
    assert aliases["BEN-BC-CM-112309907"] in correction["subjects"]
