"""The GPT/Gemini «70 new Benoist sheets» enter the fund only through the attribution gate."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
D = ROOT / "data/research/benoist/gpt-master"


def test_gate_accepts_only_named_benoist_and_holds_the_rest_with_reasons():
    acc = json.loads((D / "accepted.json").read_text(encoding="utf-8"))["records"]
    held = json.loads((D / "held.json").read_text(encoding="utf-8"))["records"]
    assert len(acc) + len(held) == 70
    assert all(h["held_because"] for h in held)
    for r in acc:
        assert r["who"] in {"Philippe Benoist", "Félix Benoist"} or "Benoist" in r["artist_credit"], r["id"]
        assert not re.search(r"guillaume[\s-]+philippe|Rameau|Vauxhall", r["title"] + r["artist_credit"], re.I), r["id"]
        assert r["city"], r["id"]
    held_ids = {h["id"] for h in held}
    assert {"gm-gc-benoist-113411749", "gm-v3-451530", "gm-v3-93025052"} <= held_ids


def test_accepted_records_that_were_downloaded_are_in_the_fund_as_benoist_with_their_basis():
    g = {w["id"]: w for w in json.loads((ROOT / "book/gallery.json").read_text(encoding="utf-8"))["works"]}
    acc = json.loads((D / "accepted.json").read_text(encoding="utf-8"))["records"]
    present = [a for a in acc if a["id"] in g]
    assert len(present) >= 40
    for a in present:
        assert g[a["id"]]["set"] == "benoist" and g[a["id"]]["u"].startswith("https://")
