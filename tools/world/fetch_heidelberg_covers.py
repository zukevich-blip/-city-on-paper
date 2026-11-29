# ruff: noqa: E501
"""Covers / title pages of «Paris dans sa splendeur» from the Heidelberg IIIF manifests (Public Domain Mark) -> data/library/heidelberg-covers.json.

Only the structural entries that name a binding / half-title / title page are kept, with the IIIF image service of that canvas.
Network: digi.ub.uni-heidelberg.de only, 3 manifests, polite User-Agent. Re-run to refresh.
"""
from __future__ import annotations

import json
import re
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
UA = "CityOnPaperResearch/1.2 (museum research; github.com/zukevich-blip/-city-on-paper)"
RU = {"einband": "Переплёт (обложка)", "schmutztitel": "Шмуцтитул", "titelblatt": "Титульный лист"}


def main() -> int:
    out = {"source": "Universitätsbibliothek Heidelberg IIIF manifests", "licence": "Public Domain Mark 1.0 (manifest license field)", "volumes": {}}
    for v in (1, 2, 3):
        url = f"https://digi.ub.uni-heidelberg.de/diglit/iiif/audiganne1861bd{v}/manifest.json"
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=90) as r:
            m = json.loads(r.read())
        assert "publicdomain/mark" in m["license"], m["license"]
        canv = {c["@id"]: c for c in m["sequences"][0]["canvases"]}
        rows = []
        for st in m.get("structures", []):
            key = re.sub(r"\W+", "", st.get("label", "").lower())
            if key in RU and st.get("canvases"):
                c = canv[st["canvases"][0]]
                rows.append({"label": RU[key], "original_label": st["label"], "canvas": c["@id"].split("/")[-1], "viewer": f"https://digi.ub.uni-heidelberg.de/diglit/audiganne1861bd{v}/{c['@id'].split('/')[-1]}",
                             "s": c["images"][0]["resource"]["service"]["@id"], "w": c["width"], "h": c["height"]})
        out["volumes"][str(v)] = {"canvases": len(canv), "metadata_author": next((x["value"] for x in m["metadata"] if x["label"] == "Author"), None), "covers": rows}
    (ROOT / "data/library/heidelberg-covers.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print({v: [c["label"] for c in d["covers"]] for v, d in out["volumes"].items()})
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
