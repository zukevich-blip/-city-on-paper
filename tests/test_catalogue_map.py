# ruff: noqa: E501
"""v1.3: the correspondence table points at existing ids, never replaces them, and keeps the package's defects visible."""
import json
from pathlib import Path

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
    assert len(G) >= 1984
    several = {k: v for k, v in M["reverse"].items() if len(v) > 1}
    assert set(several) == {"gm-gc-benoist-27559230", "gm-gc-benoist-81548800"}  # Jersey 20 listed in Bretagne; Pleyben file listed twice


def test_gaps_are_not_works_and_albums_are_covered():
    assert not any(c.startswith("BEN-JRS-PL-2") and int(c.rsplit("-", 1)[1]) >= 21 for c in M["works"])
    assert M["counts"]["canonical_works"] == 397 and M["counts"]["matched"] >= 300
    assert all(M["works"][f"BEN-PDS-PL-{n:03d}"]["library"] for n in range(1, 101) if f"BEN-PDS-PL-{n:03d}" in M["works"])


def test_package_defects_found_by_the_review_are_listed_not_hidden():
    q = M["quality"]
    assert len(q["duplicate_digital_sources"]) == 6 and len(q["works_without_direct_image_url"]) == 68
    assert len(q["specimens_without_iiif_or_highres"]) == 19 and len(q["specimens_without_licence"]) == 8
    assert len(q["stone_reuse_edges"]) == 6 and all(e["typed_as"] == "stone_reuse_hypothesis" and e["status"] == "unconfirmed" for e in q["stone_reuse_edges"])
    c = q["classification_corrections"]
    assert len(c) == 1 and c[0]["proposed"] == "original_drawing" and c[0]["status"].startswith("proposed")
