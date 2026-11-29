# ruff: noqa: E501
"""Curation of the masters' harvest: value, not volume. One work per plate (Liber Studiorum states collapse to one), no religious
figure pieces or sketchbook leaves, views and architecture first, a per-author cap and for Prokudin-Gorsky variety across places.
in: data/research/masters/<key>.json   out: list of records with the Russian author name (see MASTER_RU)."""
from __future__ import annotations

import json
import re
from pathlib import Path

D = Path(__file__).resolve().parents[2] / "data/research/masters"
MASTER_RU = {"dore": "Гюстав Доре", "roberts": "Дэвид Робертс", "allom": "Томас Аллом", "turner": "Дж. М. У. Тёрнер", "rossini": "Луиджи Россини", "atget": "Эжен Атже",
             "prokudin": "Сергей Прокудин-Горский", "gau": "Эдуард Гау", "ukhtomsky": "Константин Ухтомский", "premazzi": "Луиджи Премацци"}
CAP = {"turner": 14, "dore": 10, "roberts": 14, "allom": 10, "rossini": 12, "atget": 14, "prokudin": 36, "gau": 10, "ukhtomsky": 8, "premazzi": 8}
DENY = re.compile(r"Christ|Apparition|Quixote|Portrait|Studies? of|Sketchbook|Figure|Nativity|Virgin|Saint [A-Z][a-z]+ [A-Z]|\(verso\)|\(recto\)|Title|Frontispiece", re.I)
ARCH = re.compile(r"Palace|Palazzo|Temple|Church|Cathedral|Abbey|Castle|Bridge|Tower|Gate|Street|Square|Piazza|Rome|Roman|Venice|Tivoli|Jerusalem|Cairo|Egypt|Nubia|Seville|Giralda|Tétouan|Dendur|Constantinople|Sophia|Mosque|Paris|London|Baden|Hall|Interior|Winter|Hermitage|Kremlin|Moscow|Petersburg|monast|sobor|dvore|kreml|Samarkand|mechet|medrese|bukhar|zamok|Pavlovsk|Peterhof|Petergof", re.I)


def stem(t: str) -> str:
    t = re.sub(r"\(.*?\)|,? part [IVX\d]+.*|, plate .*|\bstate\b.*", "", t, flags=re.I)
    return re.sub(r"\W+", "", t.lower())[:36]


def curated() -> list[dict]:
    out: list[dict] = []
    for key, ru in MASTER_RU.items():
        f = D / f"{key}.json"
        if not f.exists():
            continue
        recs = json.loads(f.read_text(encoding="utf-8"))["records"]
        seen, keep = set(), []
        recs.sort(key=lambda r: (not ARCH.search(r["title"]), r.get("class") in (None, "Books"), r["title"]))
        per_place: dict[str, int] = {}
        for r in recs:
            if DENY.search(r["title"]) or not r.get("image_url") or (key != "turner" and not ARCH.search(r["title"] + " " + (r.get("medium") or "")) and key not in ("roberts", "atget", "ukhtomsky", "premazzi", "gau", "rossini")):
                continue
            s = stem(r["title"])
            if s in seen:
                continue
            q = r.get("query") or "-"
            if key == "prokudin":
                per_place[q] = per_place.get(q, 0) + 1
                if per_place[q] > 5 or not ARCH.search(r["title"]):
                    continue
            seen.add(s)
            keep.append({**r, "master": key, "master_ru": ru})
            if len(keep) >= CAP[key]:
                break
        out += keep
    return out


if __name__ == "__main__":
    from collections import Counter
    print(Counter(r["master"] for r in curated()))
