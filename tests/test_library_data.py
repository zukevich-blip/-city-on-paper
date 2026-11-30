# ruff: noqa: E501
"""Library data (v1.2): counts come from the source package, authorship is kept apart from membership, gaps stay gaps, nothing private."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LIB = ROOT / "book/library"


def album(name):
    return json.loads((LIB / f"{name}.json").read_text(encoding="utf-8"))


def test_counts_match_the_source_package():
    nice, paris, jersey = album("nice-et-savoie"), album("paris-dans-sa-splendeur"), album("jersey")
    assert len(nice["plates"]) == 105 and len(nice["pages"]) == 338
    assert sum(1 for p in nice["plates"] if p["au"]["status"] == "non_benoist") == 2
    assert len(paris["plates"]) == 100 and {p["part"] for p in paris["plates"]} == {"v1", "v2", "v3"} and any(p["k"] == "60 bis" for p in paris["plates"])
    assert len(jersey["plates"]) == 25 and [p["n"] for p in jersey["plates"] if p["gap"]] == [f"Планша {n}" for n in range(21, 26)]


def test_membership_is_not_authorship():
    paris = album("paris-dans-sa-splendeur")
    st = [p["au"]["status"] for p in paris["plates"]]
    assert st.count("pending") == 0 and st.count("non_benoist") == 21 and st.count("confirmed") == 79  # Stage 4: all 100 stones read; 21 album plates are not Benoist
    for a in ("nice-et-savoie", "paris-dans-sa-splendeur", "jersey", "bretagne-contemporaine", "rome-dans-sa-grandeur"):
        for p in album(a)["plates"]:
            au = p["au"]
            assert au["status"] in {"confirmed", "pending", "non_benoist", "after_benoist", "unknown"}
            if au["status"] == "pending":
                assert not au.get("lith") and not au.get("stone"), (a, p["k"])  # nothing is asserted for an unread signature
    for p in album("bretagne-contemporaine")["plates"]:
        assert p["au"]["status"] == "pending" and "загрузивш" in p["au"]["basis"]  # the Commons Artist field is an uploader


def test_gaps_have_no_image_and_no_fund_link():
    for p in album("jersey")["plates"]:
        if p["gap"]:
            assert p["img"] is None and p["fund"] is None and p["au"]["status"] == "unknown"


def test_links_resolve_and_images_name_their_holder():
    G = {w["id"] for w in json.loads((ROOT / "book/gallery.json").read_text(encoding="utf-8"))["works"]}
    for a in ("nice-et-savoie", "paris-dans-sa-splendeur", "jersey", "bretagne-contemporaine"):
        for p in album(a)["plates"]:
            if p["fund"]:
                assert p["fund"] in G and p["link"].startswith(("#/sheet/", "#/art/"))
            img = p["img"]
            if img:
                if img["t"] == "local":  # our own verified open-licence file
                    assert (ROOT / "book" / img["src"]).exists() and (ROOT / "book" / img["full"]).exists()
                    continue
                assert (img["t"] == "iiif" and img["s"].startswith("https://digi.ub.uni-heidelberg.de/iiif/2/")) or (img["t"] == "commons" and img["thumb"].startswith("https://upload.wikimedia.org/wikipedia/commons/thumb/") and "{w}" in img["thumb"])


def test_no_private_material_in_public_library_data():
    txt = "".join(p.read_text(encoding="utf-8") for p in LIB.glob("*.json"))
    assert not re.search(r"€|realized|estimate|lotNumber|vanishing|isEstablishedFact|controlPoints|Drouot", txt, re.I)


def test_curator_review_findings_are_in_the_data():
    nice, paris, bret = album("nice-et-savoie"), album("paris-dans-sa-splendeur"), album("bretagne-contemporaine")
    st = [p["au"]["status"] for p in nice["plates"]]
    assert st.count("non_benoist") == 2 and st.count("after_benoist") == 1  # the frontispiece is Lalaisse after a Felix croquis
    assert sum(1 for p in nice["plates"] if p["au"].get("ocr_only")) == 46  # OCR-only signatures are flagged, not asserted
    p64 = next(p for p in paris["plates"] if p["k"] == "64")
    assert "Benoist" in p64["au"]["stone"]  # stone reading kept, the conflicting museum credit disclosed
    assert next(p for p in paris["plates"] if p["k"] == "81")["au"]["status"] == "non_benoist"
    p65 = next(p for p in paris["plates"] if p["k"] == "65")
    assert [v["verified"] for v in p65["variants"]] == [False, True, False] and "Bachelier" in p65["au"]["stone"] and "Mathieu" in p65["variants"][0]["stone"]
    assert {p["k"] for p in paris["plates"] if p["au"]["checked"]} == {"64", "65", "81"}  # only what we read ourselves is called checked
    assert paris["year"] == "1861" and any(p["dup_of"] == "jersey" for p in bret["plates"])
