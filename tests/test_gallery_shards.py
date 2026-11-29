import json
from pathlib import Path

from tools.world.build_gallery_shards import BOOK, PAGE_SIZE, build


def test_gallery_shards_reproduce_canonical_order_and_first_page_budget(tmp_path: Path):
    output = BOOK / "gallery-data"
    build(BOOK / "gallery.json", tmp_path)
    assert {p.name: p.read_bytes() for p in tmp_path.iterdir()} == {
        p.name: p.read_bytes() for p in output.iterdir()
    }
    index = json.loads((output / "index.json").read_bytes())
    works = json.loads((BOOK / "gallery.json").read_bytes())["works"]
    ids = []
    for i, count in enumerate(index["pages"]):
        page = index["first"] if not i else json.loads((output / f"{i}.json").read_bytes())["rows"]
        assert len(page) == count <= PAGE_SIZE
        assert all(w["th"].startswith("img/") for w in page)
        ids.extend(w["id"] for w in page)
    assert ids == [w["id"] for w in works]
    assert index["count"] == len(ids)
    assert (output / "index.json").stat().st_size < 85_000
