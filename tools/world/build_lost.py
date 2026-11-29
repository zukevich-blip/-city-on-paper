# ruff: noqa: E501
"""«Внутри исчезнувших пространств»: rooms known to us only through pictures. Spaces are sequences of real fund works; the dossier spaces
reuse book/inside.json (plans and sections exist only where an authentic source was found). in: book/gallery.json   out: book/lost.json"""
from __future__ import annotations

import json
import re
from pathlib import Path

BOOK = Path(__file__).resolve().parents[2] / "book"
ORDER = ["Main Staircase", "Ballroom", "Concert Hall", "Blue Drawing", "The Drawing-Room", "Dining-room", "Library"]


def main() -> int:
    G = json.loads((BOOK / "gallery.json").read_text(encoding="utf-8"))["works"]
    stg = sorted((w for w in G if w["ak"] == "premazzi" and "Stieglitz" in w["to"]), key=lambda w: next((i for i, k in enumerate(ORDER) if k.lower() in w["to"].lower()), 99))
    ukh = sorted((w for w in G if w["ak"] == "ukhtomsky"), key=lambda w: w["to"])
    tui = [w for w in G if re.search(r"Tuileries|ruines de Paris", w["to"], re.I) and w["set"] in ("benoist", "open", "exhibit")][:6]
    S = [
        {"id": "tyuilri", "title": "Дворец Тюильри", "city": "Париж", "kind": "works", "time": "tuileries", "place": "tuileries",
         "lede": "Дворец, которого нет. Фасад со стороны Карусели на листах, развалины города 1871 года и сад на его месте на странице «Машины времени».", "ids": [w["id"] for w in tui],
         "missing": ["Достоверного плана и интерьеров Тюильри в собрании фонда нет: комнаты не дорисовываем."]},
        {"id": "shtiglits", "title": "Особняк барона Штиглица", "city": "Россия", "kind": "works", "lede": "Семь акварелей Луиджи Премацци, 1870 год: от парадной лестницы к бальному залу, концертному залу, гостиным, столовой и библиотеке. В записях Commons названы комнаты, а сохранность сегодня не указана.",
         "ids": [w["id"] for w in stg], "missing": ["План особняка в открытых собраниях фонда не найден."]},
        {"id": "ukhtomsky-zaly", "title": "Парадные залы Ухтомского", "city": "Россия", "kind": "works", "lede": "Акварели Константина Ухтомского: лестница, залы, столовые и коридор. Дворец каждого зала в записях указан не всегда: даём название файла.",
         "ids": [w["id"] for w in ukh], "missing": ["Планы и точное место каждого зала не подтверждены записями."]},
        {"id": "madeleine", "title": "Церковь Мадлен: от фасада в интерьер", "city": "Париж", "kind": "dossier", "dossier": "madeleine", "time": "madeleine-interior", "lede": "Обмерный план, фасад, интерьер и современные снимки: здание целиком."},
        {"id": "sainte-chapelle", "title": "Сент-Шапель: верхняя капелла", "city": "Париж", "kind": "dossier", "dossier": "sainte-chapelle", "lede": "Фасад и верхняя капелла."},
        {"id": "pantheon-paris", "title": "Пантеон в Париже: купол в разрезе", "city": "Париж", "kind": "dossier", "dossier": "pantheon-paris", "time": "pantheon", "lede": "Фасад на литографиях и разрез 1881 года."},
        {"id": "notre-dame", "title": "Нотр-Дам: план и разрез", "city": "Париж", "kind": "dossier", "dossier": "notre-dame", "time": "notre-dame", "lede": "Фасад, план и разрез из собраний с открытыми правами."},
    ]
    (BOOK / "lost.json").write_text(json.dumps({"rule": "sequences of real fund works; plans and sections only from authentic sources, otherwise the gap is stated", "spaces": S}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print([(s["id"], len(s.get("ids", []))) for s in S])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
