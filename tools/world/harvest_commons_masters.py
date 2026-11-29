# ruff: noqa: E501
"""Wikimedia Commons harvest for masters thin in museum open data (Allom, Roberts, Doré London, Atget, Ukhtomsky, Premazzi, Hau, Rossini).
One request per query, 2.5 s apart (Commons answers 429 to bursts). A file is kept only if its extmetadata licence is public-domain/CC0 and
the master's name stands in the file's Artist or title; the licence is read from the file's own metadata."""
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
UA = "CityOnPaperMuseum/1.0 (private research; contact via repository)"
Q = {
    "allom": (r"Allom", ["Thomas Allom Constantinople", "Allom Constantinople Seven Churches", "Thomas Allom lithograph palace"]),
    "roberts": (r"David Roberts|Roberts", ["David Roberts Holy Land lithograph", "David Roberts Egypt Nubia lithograph", "David Roberts Haghe lithograph Jerusalem"]),
    "dore": (r"Dor[ée]", ["Doré London a Pilgrimage", "Gustave Doré London Pilgrimage engraving"]),
    "atget": (r"Atget", ["Eugène Atget Paris 1900", "Atget photograph Paris street"]),
    "ukhtomsky": (r"Ukhtomsk|Uchtomsk|Ухтомск", ["Konstantin Ukhtomsky interior Winter Palace", "Ukhtomsky watercolor Hermitage interior"]),
    "premazzi": (r"Premazzi", ["Luigi Premazzi interior", "Premazzi watercolor Winter Palace"]),
    "gau": (r"\bHau\b|\bGau\b", ["Eduard Hau Winter Palace interior", "Edward Hau watercolor interior Hermitage"]),
    "rossini": (r"Rossini", ["Luigi Rossini Antichità Romane etching", "Rossini Vedute di Roma etching"]),
}
OKLIC = re.compile(r"public domain|\bpd\b|cc0|cc-zero", re.I)


def get(url: str):
    for k in range(4):
        r = subprocess.run(["curl", "-s", "-m", "50", "-A", UA, url], capture_output=True, text=True).stdout
        try:
            return json.loads(r)
        except ValueError:
            time.sleep(8 * (k + 1))
    return None


def main() -> int:
    for key in sys.argv[1:] or Q:
        rx, queries = Q[key]
        recs = {}
        for q in queries:
            u = ("https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=40&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=960&gsrsearch=" + urllib.parse.quote(q))
            d = get(u)
            time.sleep(2.5)
            for p in ((d or {}).get("query") or {}).get("pages", {}).values():
                ii = (p.get("imageinfo") or [{}])[0]
                em = ii.get("extmetadata") or {}
                lic = (em.get("LicenseShortName") or {}).get("value", "")
                art = re.sub(r"<[^>]+>", "", (em.get("Artist") or {}).get("value", ""))
                title = p["title"].removeprefix("File:")
                if not ii.get("thumburl") or not OKLIC.search(lic) or not re.search(rx, art + " " + title, re.I) or re.search(r"\.(tif|pdf|ogg|webm)$", title, re.I):
                    continue
                if ii.get("width", 0) < 600:
                    continue
                recs[p["pageid"]] = {"id": f"cm-{p['pageid']}", "title": re.sub(r"\.\w+$", "", title).replace("_", " "), "artist": art[:140] or key, "role": None, "date": re.sub(r"<[^>]+>", "", (em.get("DateTimeOriginal") or {}).get("value", "")) or None,
                                     "medium": None, "holder": "Wikimedia Commons", "accession": title, "record_url": ii.get("descriptionurl"), "image_url": ii["thumburl"], "rights": f"{lic} (Commons, по метаданным файла)", "credit": None, "class": None, "query": q}
        old = OUT / f"{key}.json"
        base = json.loads(old.read_text(encoding="utf-8"))["records"] if old.exists() else []
        allr = base + list(recs.values())
        old.write_text(json.dumps({"master": key, "count": len(allr), "records": allr}, ensure_ascii=False, indent=1), encoding="utf-8")
        print(key, "commons", len(recs), "total", len(allr), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
