# ruff: noqa: E501
"""Album library data: albums/index.json (the shelf) and albums/jersey.json built from fund works whose Commons file names carry the plate number.
The order of Jersey is the number in the file name (01-20); the publisher and year are not given by the sources and are not guessed.
in: book/gallery.json, book/albums/paris-dans-sa-splendeur.json   out: book/albums/jersey.json, book/albums/index.json"""
from __future__ import annotations

import json
import re
from pathlib import Path

BOOK = Path(__file__).resolve().parents[2] / "book"


def main() -> int:
    G = json.loads((BOOK / "gallery.json").read_text(encoding="utf-8"))["works"]
    pl = []
    for w in G:
        if w["set"] != "benoist" or "Île de Jersey" not in w["to"]:
            continue
        m = re.search(r"Benoist (\d{2})\b", w["to"])
        if m:
            pl.append({"n": int(m[1]), "bis": False, "volume": 1, "title": f"Лист {int(m[1])}", "image": w["i"], "record_url": w["u"], "rights": w["r"], "w": w["w"], "h": w["h"], "fund": w["id"]})
    pl.sort(key=lambda p: p["n"])
    miss = [n for n in range(1, 21) if n not in {p["n"] for p in pl}]
    J = {"id": "jersey", "title": "Album de l'Île de Jersey", "years": "год в источниках не указан", "publisher": "издатель в источниках не указан",
         "full_title": "Album de l'Île de Jersey avec coup-d'oeil sur Guernesey et les côtes de la Manche", "holder": "Wikimedia Commons (копии листов, файлы «… Félix Benoist NN»)",
         "source_url": "https://commons.wikimedia.org/wiki/Category:Album_de_l%27%C3%8Ele_de_Jersey", "order_basis": "Номер в имени файла на Commons (01–20). Это порядок самого издания по подписям файлов, не кураторская подборка.",
         "coverage": {"plates_here": len(pl), "plates_missing": miss, "bis_plates": [], "note": "Обложка и титульный лист в открытых копиях не найдены. Листы показаны так, как их назвали на Commons; роль каждого мастера уточняйте на странице работы."},
         "attribution_note": "В именах файлов назван Феликс Бенуа; кто литографировал лист и кто издал альбом, источники не говорят.", "covers": [], "plates": pl}
    (BOOK / "albums/jersey.json").write_text(json.dumps(J, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    P = json.loads((BOOK / "albums/paris-dans-sa-splendeur.json").read_text(encoding="utf-8"))
    idx = [{"id": a["id"], "title": a["title"], "years": a["years"], "publisher": a["publisher"], "n": len(a["plates"]), "cover": (a["covers"][0]["image"] if a["covers"] else a["plates"][0]["image"]), "holder": a["holder"]} for a in (P, J)]
    (BOOK / "albums/index.json").write_text(json.dumps({"albums": idx}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(len(pl), miss)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
