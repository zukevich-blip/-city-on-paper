# ruff: noqa: E501
"""Search Wikimedia Commons for Benoist sheets that neither the fund nor the library nor the catalogue holds yet (v1.3).

  python -m tools.world.search_rare_commons <out.json>

12 fixed full-text queries, 1 request per 2 s, one page of 50 each; run it from CI (the development sandbox is rate-limited by Wikimedia) and only on request,
never in a loop. Output: new candidate file titles with page ids. Nothing is added to the fund: candidates go through tools.world.verify_candidates
(licence, identity, duplicate and image checks) and a human decision first.
"""
from __future__ import annotations

import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
UA = "CityOnPaperResearch/1.3 (museum research; github.com/zukevich-blip/-city-on-paper)"
API = "https://commons.wikimedia.org/w/api.php"
QUERIES = ["Félix Benoist lithographie", "Philippe Benoist lithographie", "Benoist del. Charpentier lith.", "La Normandie illustrée Benoist", "La Bretagne contemporaine Benoist",
           "Nice et Savoie Benoist", "Album de l'île de Jersey Benoist", "Rome dans sa grandeur Benoist", "Paris dans sa splendeur Benoist", "Nantes et la Loire-Inférieure Benoist",
           "Benoist Bayot lith.", "Benoist Cicéri lith."]
EXCLUDE = re.compile(r"guillaume[-\s]philippe|antoine[-\s]benoist|\.(pdf|djvu|ogg|webm|svg|tif)$", re.I)


def known_ids() -> set[int]:
    ids: set[int] = set()
    for w in json.loads((ROOT / "book/gallery.json").read_text(encoding="utf-8"))["works"]:
        m = re.search(r"(\d{5,})$", w["id"])
        if m:
            ids.add(int(m[1]))
    vf = ROOT / "data/collection/candidate-verification.json"
    if vf.exists():
        ids |= {r["pageid"] for r in json.loads(vf.read_text(encoding="utf-8"))["records"]}
    return ids


def new_candidates(rows: list[dict], known: set[int]) -> list[dict]:
    """rows: [{pageid, title}] from the API; returns the unseen file pages, de-duplicated, minus documents and other persons."""
    seen: dict[int, dict] = {}
    for r in rows:
        if r["pageid"] in known or r["pageid"] in seen or EXCLUDE.search(r["title"]):
            continue
        seen[r["pageid"]] = {"pageid": r["pageid"], "file": r["title"], "url": "https://commons.wikimedia.org/wiki/" + urllib.parse.quote(r["title"].replace(" ", "_"), safe=":/(),'")}
    return sorted(seen.values(), key=lambda x: x["file"])


def main(out: Path) -> int:
    rows: list[dict] = []
    for q in QUERIES:
        url = f"{API}?{urllib.parse.urlencode({'action': 'query', 'format': 'json', 'list': 'search', 'srsearch': q, 'srnamespace': 6, 'srlimit': 50})}"
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=40) as r:
                rows += [{"pageid": x["pageid"], "title": x["title"], "query": q} for x in json.loads(r.read())["query"]["search"]]
        except Exception as e:
            print("query failed", q, e, flush=True)
        time.sleep(2)
    cands = new_candidates(rows, known_ids())
    out.write_text(json.dumps({"queries": QUERIES, "raw_hits": len(rows), "new_candidates": cands}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(len(rows), "hits;", len(cands), "new candidates")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(Path(sys.argv[1])))
