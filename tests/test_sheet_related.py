"""Related copies / disputed matches: symmetric, point at existing works, never self, never merge."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_related_links_are_symmetric_and_resolve():
    G = {w["id"]: w for w in json.loads((ROOT / "book/gallery.json").read_text(encoding="utf-8"))["works"]}
    R = json.loads((ROOT / "book/sheet-related.json").read_text(encoding="utf-8"))["related"]
    assert R
    for a, lst in R.items():
        assert a in G and G[a]["set"] == "benoist"
        assert len(lst) <= 6 and all(x["id"] != a and x["id"] in G for x in lst)
        assert all(x["kind"] in {"same_holder_other_copy", "disputed"} for x in lst)
    for a, lst in R.items():  # a is listed by b unless b's list was capped at 6
        for x in lst:
            back = R.get(x["id"], [])
            assert any(y["id"] == a for y in back) or len(back) == 6


def test_related_does_not_change_the_fund():
    G = json.loads((ROOT / "book/gallery.json").read_text(encoding="utf-8"))
    assert G["count"] == len(G["works"]) >= 1984
