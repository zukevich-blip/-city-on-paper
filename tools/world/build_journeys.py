# ruff: noqa: E501
"""Thematic routes from real fund works. Every stop is a fund work with its own source record; captions are the record's title, date and holder,
so no route says more than its sources do. Selection is by rule (author, city, date), then ordered by date.
in: book/gallery.json   out: book/journeys.json"""
from __future__ import annotations

import json
import re
from pathlib import Path

BOOK = Path(__file__).resolve().parents[2] / "book"


def year(w):
    m = re.search(r"\b(1[5-9]\d\d)\b", str(w.get("d") or ""))
    return int(m[1]) if m else None


def main() -> int:
    G = json.loads((BOOK / "gallery.json").read_text(encoding="utf-8"))["works"]
    by = {w["id"]: w for w in G}

    def ids(*xs):
        return [by[x] for x in xs if x in by]

    def pick(pred, n, per_author=None):
        out, cnt = [], {}
        for w in sorted(G, key=lambda w: (-(w["w"] * w["h"]), w["id"])):
            if pred(w):
                a = w["ak"]
                if per_author and cnt.get(a, 0) >= per_author:
                    continue
                cnt[a] = cnt.get(a, 0) + 1
                out.append(w)
                if len(out) >= n:
                    break
        return out

    T = lambda w, rx: re.search(rx, w["to"], re.I)  # noqa: E731
    J = [
        {"id": "ischeznuvshiy-parizh", "title": "Исчезнувший Париж", "lede": "Тюильри, ратуша, рынки и развалины 1871 года на листах Бенуа, в городских оттисках и на снимках Атже. Каждый лист показывает город таким, каким его видел автор, и подписан музеем.",
         "stops": ids("bs-parismusees-320290166", "bs-parismusees-320294285", "bs-parismusees-200009791", "bs-parismusees-320290537", "bs-parismusees-320210218", "bs-parismusees-320262846", "bs-parismusees-320074413") + pick(lambda w: w["ak"] == "atget", 5),
         "place": {"bs-parismusees-320290166": "tuileries"}},
        {"id": "imperiya-dvortsy", "title": "Дворцы и интерьеры Российской империи", "lede": "Акварельные интерьеры Ухтомского и Премацци и снимки Прокудина-Горского 1905–1915 годов: парадные залы, соборы и монастыри.",
         "stops": pick(lambda w: w["ak"] == "ukhtomsky", 5) + pick(lambda w: w["ak"] == "premazzi", 5) + pick(lambda w: w["ak"] == "prokudin" and T(w, r"sobor|kreml|dvor|monast"), 6), "place": {}},
        {"id": "italiya-xix", "title": "Италия XIX века", "lede": "Рим, Венеция и тосканские города в акварелях, гравюрах и фотохромах XIX века: от Робертса и Россини до цветных открыток 1890-х.",
         "stops": pick(lambda w: (w["c"] in ("Рим", "Венеция", "Флоренция", "Неаполь", "Милан", "Верона") or T(w, r"Volterra|Duomo|Roma|Venezia")) and year(w) and 1800 <= year(w) <= 1905 and w["ak"] != "giovanni-battista-piranesi", 12, per_author=3), "place": {}},
        {"id": "london-architektura", "title": "Архитектура Лондона", "lede": "Лондон Шоттера Бойса и Гюстава Доре: от величественных зданий до улиц Уайтчепела.",
         "stops": pick(lambda w: w["c"] == "Лондон" and year(w) and 1800 <= year(w) <= 1900 and w["ak"] != "dore", 7, per_author=7) + pick(lambda w: w["ak"] == "dore" and T(w, r"London|Ludgate|Whitechapel|Pilgrimage"), 5), "place": {}},
        {"id": "puteshestviya-na-vostok", "title": "Путешествия на Восток", "lede": "Святая земля и Египет Робертса, Константинополь Алломa, Самарканд и Бухара Прокудина-Горского: Восток глазами путешественников двух столетий.",
         "stops": pick(lambda w: w["ak"] == "roberts" and year(w) and year(w) < 1860, 6) + pick(lambda w: w["ak"] == "allom" and T(w, r"Constantinople|Palace|Eyoub"), 5) + pick(lambda w: w["ak"] == "prokudin" and T(w, r"Samarkand|Bukhar"), 5), "place": {}},
    ]
    out = []
    for j in J:
        st = sorted(j["stops"], key=lambda w: (year(w) or 9999, w["id"]))
        out.append({"id": j["id"], "title": j["title"], "lede": j["lede"], "stops": [{"id": w["id"], "place": j["place"].get(w["id"])} for w in st]})
    (BOOK / "journeys.json").write_text(json.dumps({"routes": out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print([(r["id"], len(r["stops"])) for r in out])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
