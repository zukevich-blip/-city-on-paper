# ruff: noqa: E501
"""Related copies and disputed matches between Benoist works (v1.1).

out: book/sheet-related.json  {fund_id: [{"id", "link", "title", "holder", "kind", "score"}]}

Nothing is merged or removed. Two works with nearly the same title are shown to each other as
  "same_holder_other_copy" (same holder, different accession: probably another impression) or
  "disputed" (different holders / sources: may be the same plate or a different one, not confirmed).
The visitor and the curator decide; the page says so.
"""
from __future__ import annotations

import itertools
import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
STOP = {"les", "des", "the", "vue", "vues", "paris", "dans", "sur", "lithographie", "benoist", "del", "imp", "lemercier", "por", "and", "von", "histoire"}


def toks(t: str) -> set[str]:
    t = unicodedata.normalize("NFD", (t or "").lower())
    t = re.sub("[̀-ͯ]", "", t)
    t = re.sub(r"\([^)]*\)|\.jpe?g|\d+|lccn\w*", " ", t)
    return {x for x in re.findall(r"[a-zа-я]{3,}", t) if x not in STOP}


def link(w: dict) -> str:
    return "#/sheet/" + (w["id"][3:] if w["id"].startswith("bs-") else w["id"])


def main() -> int:
    works = [w for w in json.loads((ROOT / "book/gallery.json").read_text(encoding="utf-8"))["works"] if w["set"] == "benoist"]
    T = {w["id"]: toks(w["to"]) for w in works}
    out: dict[str, list[dict]] = {}
    for a, b in itertools.combinations(works, 2):
        A, B = T[a["id"]], T[b["id"]]
        if len(A) < 4 or len(B) < 4:
            continue
        s = len(A & B) / len(A | B)
        if s < 0.8:
            continue
        kind = "same_holder_other_copy" if a["m"] == b["m"] and a["n"] != b["n"] else "disputed"
        for x, y in ((a, b), (b, a)):
            out.setdefault(x["id"], []).append({"id": y["id"], "link": link(y), "title": y["t"][:90], "holder": y["m"][:60], "kind": kind, "score": round(s, 2)})
    for k in out:
        out[k] = sorted(out[k], key=lambda r: -r["score"])[:6]
    (ROOT / "book/sheet-related.json").write_text(json.dumps({"rule": "similar titles only; never merged, never removed; unconfirmed", "related": out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(out)} works with related entries; {sum(len(v) for v in out.values())} links")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
