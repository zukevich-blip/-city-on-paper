import json
from pathlib import Path

from PIL import Image

from tools.world.gallery_evidence import bucket, build
from tools.world.ingest_iiif_album import album
from tools.world.review_benoist_queue import reconcile


def test_visual_duplicate_preserves_distinct_museum_records(tmp_path: Path):
    image = tmp_path / "a.png"
    Image.new("RGB", (16, 16), "white").save(image)
    shared = {"i": "a.png", "th": "a.png", "a": "Auteur", "r": "CC0", "c": "Paris", "m": "Museum"}
    works = [
        shared | {"id": name, "t": name, "u": f"https://example.com/{name}", "n": name}
        for name in ("one", "two")
    ]
    (tmp_path / "gallery.json").write_text(json.dumps({"works": works}))
    shards, ledger = build(tmp_path)
    assert ledger["digital_derivative_groups"] == [["one", "two"]]
    assert ledger["records"]["one"]["source"] != ledger["records"]["two"]["source"]
    assert shards[bucket("one")]["one"][0][-2:] == [0, True]


def test_iiif_retains_canvas_rights_and_order_without_network():
    rights = "https://creativecommons.org/publicdomain/mark/1.0/"
    manifest = {
        "id": "https://example.com/iiif/manifest", "type": "Manifest", "rights": rights,
        "items": [
            {"id": f"https://example.com/canvas/{n}", "label": {"fr": [f"Planche {n}"]}}
            for n in (2, 1, 2)
        ],
    }
    outcome = album(manifest)
    assert [p["title"] for p in outcome["plates"]] == ["Planche 2", "Planche 1"]
    assert all(p["rights_as_listed"] == rights for p in outcome["plates"])
    assert outcome["status"] == "intake_only_pending_curatorial_review"


def test_queue_reconciliation_identifies_holders_without_promoting(tmp_path: Path):
    url = "https://commons.wikimedia.org/wiki/File:Old_city.jpg"
    review = reconcile(
        [{"id": "v3-1", "title": "Place", "record_url": url}],
        [{"src_id": "commons-1", "title": "Place", "record_url": url}],
        [], [], tmp_path,
    )
    assert len(review["overlaps"]) == 1
    assert review["caption_queue_unique_external"] == 1
    assert all(r["decision"] == "manual_review_required" for r in review["records"])
