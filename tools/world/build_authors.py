# ruff: noqa: E501
"""Author collections for the museum: people, never surnames. Philippe Benoist, Félix Benoist, joint sheets and «Benoist, not specified» are four
separate entries; Guillaume-Philippe Benoist is another person and has no collection. Life dates/description come from Wikidata and carry its URL.
in: book/gallery.json, data/research/masters/wikidata.json   out: book/authors.json"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BOOK = ROOT / "book"
RU = {"dore": "Гюстав Доре", "roberts": "Дэвид Робертс", "allom": "Томас Аллом", "turner": "Дж. М. У. Тёрнер", "rossini": "Луиджи Россини", "atget": "Эжен Атже",
      "prokudin": "Сергей Прокудин-Горский", "gau": "Эдуард Гау", "ukhtomsky": "Константин Ухтомский", "premazzi": "Луиджи Премацци"}
BN = {"philippe": ("philippe-benoist", "Филипп Бенуа"), "felix": ("felix-benoist", "Феликс Бенуа"), "both": ("benoist-joint", "Бенуа: совместные листы (названы оба)"),
      "unspecified": ("benoist-unspecified", "Бенуа, имя в записи не указано")}
NOTE = {
    "dore": "Открытые собрания дают немного: у Доре в открытом доступе в основном иллюстрации «Лондон: паломничество» (Yale Center for British Art, через Commons) и рисунки Метрополитен.",
    "allom": "Иллюстрации к «Константинополю и красотам Семи церквей Малой Азии» (текст Роберта Уолша) и один конкурсный рисунок. Часть листов выполнена гравёром по рисунку Алломa, это указано в роли.",
    "roberts": "Акварели Метрополитен и литографии серии «Святая земля, Сирия, Идумея, Аравия, Египет и Нубия» (литограф Луи Аге).",
    "turner": "Отобраны отдельные листы «Liber Studiorum» без повторов по состояниям оттиска, и рисунки.",
    "rossini": "В открытых собраниях найдено три листа; серия «Древности Рима» требует отдельного сбора (задача для Codex).",
    "atget": "Парижские фотографии начала XX века: уличные ремёсла, кварталы и фонтаны.",
    "prokudin": "Цветная и чёрно-белая съёмка Российской империи 1905–1915 годов (Library of Congress). Названия даны в транслитерации библиотеки.",
    "gau": "Акварели Эдуарда Гау в открытых собраниях и на Commons найти не удалось: пустая полка честнее подмены.",
    "ukhtomsky": "Акварели парадных интерьеров (лестница, залы, столовые). Какому дворцу принадлежит каждый зал, записи Commons указывают не всегда: ставим название файла.",
    "premazzi": "Интерьеры дворца барона Штиглица и итальянские виды.",
    "philippe-benoist": "Рисовальщик и литограф. Роль на каждом листе указана так, как её называет источник; где источник роли не называет, это сказано.",
    "felix-benoist": "Рисовальщик с натуры: Бретань, Джерси, Нант и Луара, Париж. Многие листы литографировали другие мастера.",
    "benoist-joint": "Листы, где в записи названы и Филипп, и Феликс; кто что сделал, указано по записи. Родство между ними документально не доказано: слово «братья» мы не используем.",
    "benoist-unspecified": "Записи с фамилией Benoist без имени: не приписываются ни Филиппу, ни Феликсу.",
}


def main() -> int:
    works = json.loads((BOOK / "gallery.json").read_text(encoding="utf-8"))["works"]
    wd = json.loads((ROOT / "data/research/masters/wikidata.json").read_text(encoding="utf-8"))
    groups: dict[str, list[dict]] = {}
    for w in works:
        if w["set"] == "benoist":
            bn = w["at"]["bn"]
            if bn in BN:
                groups.setdefault(BN[bn][0], []).append(w)
        elif w["id"].startswith("ms-"):
            groups.setdefault(w["ak"], []).append(w)
    names = {**RU, **{k: v for k, v in BN.values()}}
    order = ["philippe-benoist", "felix-benoist", "benoist-joint", "benoist-unspecified", *RU]
    people = []
    for key in order:
        ws = groups.get(key, [])
        meta = wd.get(key)
        ws.sort(key=lambda w: (-(w["w"] * w["h"] > 600_000), w["id"]))
        people.append({"key": key, "name": names[key], "n": len(ws), "ids": [w["id"] for w in ws], "cover": [w["id"] for w in ws[:6]], "note": NOTE.get(key, ""),
                       "life": {"born": meta["born"], "died": meta["died"], "desc": meta.get("desc_ru") or meta.get("desc_en"), "url": meta["url"]} if meta else None,
                       "sources": sorted({w["m"] for w in ws}), "rights": sorted({w["r"] for w in ws})[:6]})
    guil = [w["id"] for w in works if "Guillaume Philippe" in w["a"]]
    (BOOK / "authors.json").write_text(json.dumps({"rule": "people, not surnames; Guillaume-Philippe Benoist is another person and has no collection here", "other_person_works": guil, "people": people}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print([(p["key"], p["n"]) for p in people])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
