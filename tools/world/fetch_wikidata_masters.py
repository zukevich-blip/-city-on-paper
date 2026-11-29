# ruff: noqa: E501
"""Life dates and one-line descriptions of the museum's authors from Wikidata (the source is printed beside every fact).
Different people with the surname Benoist are separate entries and are never merged. out: data/research/masters/wikidata.json"""
from __future__ import annotations

import json
import subprocess
import time
import urllib.parse
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / "data/research/masters/wikidata.json"
UA = "CityOnPaperMuseum/1.0 (private research)"
# key -> (search string, year of birth that must match, so a namesake is never taken)
WHO = {"philippe-benoist": ("Philippe Benoist lithographer", 1813), "felix-benoist": ("Félix Benoist lithographer", 1818), "dore": ("Gustave Doré", 1832), "roberts": ("David Roberts painter", 1796),
       "allom": ("Thomas Allom", 1804), "turner": ("J. M. W. Turner", 1775), "rossini": ("Luigi Rossini engraver", 1790), "atget": ("Eugène Atget", 1857), "prokudin": ("Sergey Prokudin-Gorsky", 1863),
       "gau": ("Eduard Hau", 1807), "ukhtomsky": ("Konstantin Ukhtomsky", 1818), "premazzi": ("Luigi Premazzi", 1814)}


FIXED = {"roberts": "Q369776", "rossini": "Q3840107", "gau": "Q7767", "philippe-benoist": "Q26309223", "allom": "Q1131981"}  # found by hand from the search lists; year of birth is still checked


def get(u):
    for k in range(4):
        r = subprocess.run(["curl", "-s", "-m", "40", "-A", UA, u], capture_output=True, text=True).stdout
        try:
            return json.loads(r)
        except ValueError:
            time.sleep(6 * (k + 1))
    return None


def year(claims, p):
    try:
        return int(claims[p][0]["mainsnak"]["datavalue"]["value"]["time"][1:5])
    except (KeyError, IndexError, ValueError, TypeError):
        return None


def main() -> int:
    out = {}
    for key, (q, born) in WHO.items():
        d = get("https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&language=en&limit=6&search=" + urllib.parse.quote(q))
        time.sleep(1.5)
        hits = [{"id": FIXED[key]}] if key in FIXED else (d or {}).get("search", [])
        for hit in hits:
            e = get(f"https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels|descriptions|claims&languages=ru|en&ids={hit['id']}")
            time.sleep(1.5)
            ent = ((e or {}).get("entities") or {}).get(hit["id"]) or {}
            c = ent.get("claims") or {}
            b, dd = year(c, "P569"), year(c, "P570")
            if b and abs(b - born) <= 1:
                lab = ent.get("labels") or {}
                des = ent.get("descriptions") or {}
                out[key] = {"qid": hit["id"], "url": "https://www.wikidata.org/wiki/" + hit["id"], "label_ru": (lab.get("ru") or {}).get("value"), "label_en": (lab.get("en") or {}).get("value"),
                            "desc_ru": (des.get("ru") or {}).get("value"), "desc_en": (des.get("en") or {}).get("value"), "born": b, "died": dd}
                break
        print(key, out.get(key, {}).get("qid"), out.get(key, {}).get("born"), out.get(key, {}).get("died"), flush=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
