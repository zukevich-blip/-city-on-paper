# ruff: noqa: E501
"""Open-access harvest for the museum's master authors: Doré, Roberts, Allom, Turner, Rossini, Atget, Prokudin-Gorsky, Gau (Hau),
Ukhtomsky, Premazzi. Sources: Met Open Access (isPublicDomain), Art Institute of Chicago (is_public_domain), Library of Congress
Prokudin-Gorskii collection ("no known restrictions", kept distinct from CC0). Rights come from the holder's own flag; nothing is guessed.

out: data/research/masters/<key>.json  (records only; images are fetched by build_gallery)
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
import time
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "data/research/masters"
UA = "CityOnPaperMuseum/1.0 (private research; open-access harvest)"

MASTERS = {
    "dore": {"name": "Гюстав Доре", "rx": r"Gustave Dor[ée]|Dor[ée], Gustave", "met": ["Gustave Doré"], "aic": ["Gustave Dore", "Gustave Doré"]},
    "roberts": {"name": "Дэвид Робертс", "rx": r"David Roberts", "met": ["David Roberts"], "aic": ["David Roberts"]},
    "allom": {"name": "Томас Аллом", "rx": r"Thomas Allom|Allom, Thomas", "met": ["Thomas Allom"], "aic": ["Thomas Allom"]},
    "turner": {"name": "Джозеф Мэллорд Уильям Тёрнер", "rx": r"J\.?\s?M\.?\s?W\.? Turner|Joseph Mallord William Turner|Turner, J", "met": ["J. M. W. Turner", "Joseph Mallord William Turner"], "aic": ["J. M. W. Turner", "Joseph Mallord William Turner"]},
    "rossini": {"name": "Луиджи Россини", "rx": r"Luigi Rossini|Rossini, Luigi", "met": ["Luigi Rossini"], "aic": ["Luigi Rossini"]},
    "atget": {"name": "Эжен Атже", "rx": r"Eug[eè]ne Atget|Atget, Eug", "met": ["Eugène Atget"], "aic": ["Eugène Atget", "Eugene Atget"]},
    "gau": {"name": "Эдуард Гау", "rx": r"Eduard Hau|Edward Hau|Gau, Eduard|Franz Christian Gau|Gau, Franz", "met": ["Eduard Hau", "Franz Christian Gau"], "aic": ["Eduard Hau", "Franz Christian Gau"]},
    "ukhtomsky": {"name": "Константин Ухтомский", "rx": r"Ukhtomsk|Uchtomsk|Ухтомск", "met": ["Konstantin Ukhtomsky"], "aic": ["Konstantin Ukhtomsky"]},
    "premazzi": {"name": "Луиджи Премацци", "rx": r"Premazzi", "met": ["Luigi Premazzi"], "aic": ["Luigi Premazzi"]},
}
PROK_QUERIES = ["Peterhof", "Pavlovsk", "Tsarskoe Selo", "Moscow", "Kremlin", "monastery", "cathedral", "palace", "Samarkand", "Bukhara", "Saint Petersburg", "Novgorod", "Vladimir", "Yaroslavl", "Rostov"]


def get(url: str):
    for _ in range(3):
        r = subprocess.run(["curl", "-s", "-m", "40", "-A", UA, url], capture_output=True, text=True).stdout
        try:
            return json.loads(r)
        except ValueError:
            time.sleep(3)
    return None


def met(key: str, m: dict) -> list[dict]:
    ids: list[int] = []
    for q in m["met"]:
        d = get("https://collectionapi.metmuseum.org/public/collection/v1.1/search?isPublicDomain=true&hasImages=true&q=" + urllib.parse.quote(q))
        ids += (d or {}).get("objectIDs") or []
    out = []
    for oid in dict.fromkeys(ids):
        o = get(f"https://collectionapi.metmuseum.org/public/collection/v1/objects/{oid}")
        time.sleep(0.12)
        if not o or not o.get("isPublicDomain") or not o.get("primaryImage"):
            continue
        if not re.search(m["rx"], " ".join(str(o.get(k) or "") for k in ("artistDisplayName", "artistAlphaSort")), re.I):
            continue
        out.append({"id": f"met-{oid}", "title": o["title"], "artist": o["artistDisplayName"], "role": o.get("artistRole"), "date": o.get("objectDate"), "medium": o.get("medium"),
                    "holder": "The Metropolitan Museum of Art", "accession": o.get("accessionNumber"), "record_url": o["objectURL"], "image_url": o["primaryImage"],
                    "rights": "Public Domain (Met Open Access, isPublicDomain=true)", "credit": o.get("creditLine"), "class": o.get("classification")})
        if len(out) >= 90:
            break
    return out


def aic(key: str, m: dict) -> list[dict]:
    out = []
    for q in m["aic"]:
        d = get("https://api.artic.edu/api/v1/artworks/search?limit=60&fields=id,title,artist_title,date_display,image_id,is_public_domain,medium_display,main_reference_number,classification_title&query[bool][must][0][match_phrase][artist_title]="
                + urllib.parse.quote(q) + "&query[bool][must][1][term][is_public_domain]=true")
        for a in (d or {}).get("data", []):
            if not a.get("image_id") or not a.get("is_public_domain") or not re.search(m["rx"], a.get("artist_title") or "", re.I):
                continue
            out.append({"id": f"aic-{a['id']}", "title": a["title"], "artist": a["artist_title"], "role": None, "date": a.get("date_display"), "medium": a.get("medium_display"),
                        "holder": "Art Institute of Chicago", "accession": a.get("main_reference_number"), "record_url": f"https://www.artic.edu/artworks/{a['id']}",
                        "image_url": f"https://www.artic.edu/iiif/2/{a['image_id']}/full/843,/0/default.jpg", "rights": "Public Domain (AIC is_public_domain=true, CC0)", "credit": None, "class": a.get("classification_title")})
        time.sleep(0.3)
    return out


def prokudin() -> list[dict]:
    out, seen = [], set()
    for q in PROK_QUERIES:
        d = get("https://www.loc.gov/pictures/search/?fo=json&c=60&q=" + urllib.parse.quote("Prokudin-Gorskii " + q))
        for r in (d or {}).get("results", []):
            item = (r.get("links") or {}).get("item")
            img = (r.get("image") or {}).get("full") or ""
            if not item or item in seen or "Prokudin" not in (r.get("creator") or ""):
                continue
            seen.add(item)
            out.append({"id": "loc-" + item.rstrip("/").split("/")[-1], "title": r["title"], "artist": "Sergei Mikhailovich Prokudin-Gorskii", "role": "photographer", "date": r.get("created_published_date") or r.get("created"),
                        "medium": r.get("medium"), "holder": "Library of Congress", "accession": r.get("call_number"), "record_url": item, "image_url": img,
                        "rights": "Нет известных ограничений на публикацию (LoC); не CC0", "credit": None, "class": "photograph", "query": q})
        time.sleep(1.0)
    return out


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    keys = sys.argv[1:] or [*MASTERS, "prokudin"]
    for k in keys:
        recs = prokudin() if k == "prokudin" else met(k, MASTERS[k]) + aic(k, MASTERS[k])
        (OUT / f"{k}.json").write_text(json.dumps({"master": k, "count": len(recs), "records": recs}, ensure_ascii=False, indent=1), encoding="utf-8")
        print(k, len(recs), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
