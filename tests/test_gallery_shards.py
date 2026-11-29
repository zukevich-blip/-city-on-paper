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


def test_immersive_consumers_and_visual_shards_resolve_canonical_ids():
    def read(name):
        return json.loads((BOOK / (name + ".json")).read_bytes())

    works = {row["id"]: row for row in read("gallery")["works"]}
    assert len(works) == read("gallery")["count"]
    author_ids = {key for author in read("authors")["people"] for key in author["ids"] + author["cover"]}
    journey_ids = {stop["id"] for route in read("journeys")["routes"] for stop in route["stops"]}
    time_ids = {key for site in read("time")["sites"] for key in site["related"]}
    assert (author_ids | journey_ids | time_ids) <= works.keys()

    sheets = {row["id"] for row in read("benoist-sheets")["sheets"]}
    assert all(works["bs-" + key]["link"] == "#/sheet/" + key for key in sheets)

    visual_ids = set()
    for path in (BOOK / "visual-data").glob("v1-*.json"):
        data = json.loads(path.read_bytes())
        assert not (visual_ids & data.keys())
        visual_ids.update(data)
        assert {neighbor[0] for group in data.values() for neighbor in group} <= works.keys()
    assert visual_ids == works.keys()
