# ruff: noqa: E501
"""Public data for «Библиотека Бенуа» (v1.2) from the Gemini Stage 3 package.

in : data/research/benoist/gemini-collector/stage3/packages/benoist-complete-albums/0[1-5]_*.json  (files 06 sizes, 07 market, 08 geometry are NOT read here)
out: book/library/index.json, book/library/<album>.json

Rules baked in:
 - album membership is stored apart from authorship: `au.status` is confirmed | pending | non_benoist | unknown; a plate of a Charpentier album is never called a Benoist work by membership alone;
 - Commons "Artist" of a photographed plate is an uploader/credit, not the lithographer (`credit`);
 - gaps stay gaps (Jersey 21-25, Bretagne plates missing from open digitisation): no invented plates;
 - images are described, never downloaded: IIIF service URLs (Heidelberg, Public Domain Mark) and Commons thumbnail templates; the reader loads them lazily;
 - no prices, lots, geometry or computed coordinates.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "data/research/benoist/gemini-collector/stage3/packages/benoist-complete-albums"
OUT = ROOT / "book/library"
UPL = re.compile(r"https://upload\.wikimedia\.org/wikipedia/commons/(\w/\w\w)/([^?]+)")


def load(name: str):
    return json.loads((SRC / name).read_text(encoding="utf-8"))


def pid_index() -> dict[int, dict]:
    idx: dict[int, dict] = {}
    for w in json.loads((ROOT / "book/gallery.json").read_text(encoding="utf-8"))["works"]:
        m = re.search(r"(\d{5,})$", w["id"])
        if m and (int(m[1]) not in idx or w["set"] == "benoist"):
            idx[int(m[1])] = w
    return idx


def fund_link(w: dict | None) -> tuple[str | None, str | None]:
    if not w:
        return None, None
    if w["set"] == "benoist":
        return w["id"], "#/sheet/" + (w["id"][3:] if w["id"].startswith("bs-") else w["id"])
    return w["id"], "#/art/" + w["id"]


def commons_img(full_url: str | None, page_url: str, w: int | None, h: int | None, lic: str | None) -> dict | None:
    m = UPL.match(full_url or "")
    if not m:
        return None
    base = f"https://upload.wikimedia.org/wikipedia/commons/thumb/{m[1]}/{m[2]}/{{w}}px-{m[2]}"
    return {"t": "commons", "thumb": base, "page": page_url, "w": w, "h": h, "lic": lic}


def dims(s: str | None) -> tuple[int | None, int | None]:
    m = re.match(r"\s*(\d+)\s*[×x]\s*(\d+)", s or "")
    return (int(m[1]), int(m[2])) if m else (None, None)


BASIS_RU = {"visual_stone_inspection": "подпись на камне прочитана глазом", "polona_alto_ocr": "подпись распознана автоматически (OCR), глазом не проверена",
            "polona_alto_and_visual": "подпись распознана автоматически и сверена глазом"}
# curator review (Stage 3 check against the Heidelberg images): stone reading differs from the credit text in the package
PARIS_STONE = {"64": ("Ph. Benoist del. & lith. (прочитано на камне при проверке)", "В записи Paris Musées G.30722 литографом назван Adolphe Bayot: источники расходятся."),
               "81": ("Jules David del. & lith. (прочитано на камне при проверке)", "В записи Paris Musées G.41115 литографом назван Adolphe Bayot: источники расходятся."),
               "23": (None, "Роль Eugène Cicéri как литографа назвала запись Paris Musées G.25181; Бенуа на камне не проверен."),
               "94": (None, "Имя Félix Benoist взято со страницы Commons 10485685; на камне не проверено.")}


def nice(idx) -> dict:
    d = load("01_nice_et_savoie_338_pages_index.json")
    by_pid = {p["commonsPageId"]: p for p in d["platesCatalog105"]}
    parts = [{"id": f"p{x['part']}", "label": x["label"], "plates": (x.get("counts") or {}).get("totalHorsTexte")} for x in d["partSummaries"]]
    plates, pages = [], []
    for p in d["pagesIndex338"]:
        w, h = dims(p.get("pixelDimensions"))
        pl = by_pid.get(p["commonsPageId"])
        img = commons_img(p.get("fullImageUrl"), p["commonsUrl"], w, h, "Public domain")
        pages.append({"i": p["globalCommonsIndex"], "part": f"p{p['part']}", "role": p["pageRole"], "label": p.get("polonaPaginationLabel"), "img": img, "plate": pl["globalPlateNumber"] if pl else None})
    for p in d["platesCatalog105"]:
        role = p["benoistRole"]
        status = "non_benoist" if role == "non_benoist_coauthor_plate" else "after_benoist" if role == "croquis_original_only" else "confirmed"
        w, h = dims(p.get("pixelDimensions"))
        fid, link = fund_link(idx.get(p["commonsPageId"]))
        plates.append({"k": str(p["globalPlateNumber"]), "n": f"Планша {p['globalPlateNumber']}", "t": p["printedTitle"], "part": f"p{p['part']}", "sec": p.get("arrondissement") or p.get("section"), "tp": p.get("correspondingTextPage"), "type": p["plateType"],
                       "img": commons_img(p.get("fullImageUrl"), p["commonsUrl"], w, h, "Public domain"),
                       "au": {"status": status, "stone": p.get("stoneCreditInscription"), "drawer": p.get("drawer"), "lith": p.get("lithographer"), "figs": p.get("figures"), "role": role, "basis": BASIS_RU.get(p.get("authorshipVerificationMethod"), p.get("authorshipVerificationMethod")), "ocr_only": p.get("authorshipVerificationMethod") == "polona_alto_ocr"},
                       "fund": fid, "link": link})
    covers = [{"label": {"title_page": "Титульный лист", "frontispiece": "Фронтиспис", "section_title_or_half_title": "Титул раздела", "table_of_contents": "Оглавление книги"}[x["role"]], "page": x["i"], "img": x["img"], "part": x["part"]}
              for x in pages if x["role"] in ("title_page", "frontispiece", "section_title_or_half_title")]
    return {"id": "nice-et-savoie", "covers": covers, "title": "Nice et Savoie", "full_title": d["title"], "year": d["year"], "imprint": d["publisher"], "parts": parts, "plates": plates, "pages": pages,
            "count_note": "105 внетекстовых листов в расширенном составе (90 литографий + 2 карты в основном издании, 103 литографии с приложением по Грассу); подтверждено по печатным таблицам планш.",
            "source": {"name": "Wikimedia Commons (сканы Polona, Biblioteka Narodowa)", "rights": "Public domain (по странице файла Commons)"}}


def paris(idx) -> dict:
    d = load("03_paris_dans_sa_splendeur_reconstruction.json")
    parts = [{"id": f"v{v['volume']}", "label": v["label"], "plates": v["platesInVolume"], "iiif": v["iiifManifestUrl"], "viewer": v["viewerUrl"]} for v in d["volumeSummaries"]]
    existing = {w["id"]: w for w in json.loads((ROOT / "book/gallery.json").read_text(encoding="utf-8"))["works"]}
    plates = []
    for p in d["plates100"]:
        st = {"confirmed_benoist_or_coauthor": "confirmed", "confirmed_non_benoist_coauthor": "non_benoist"}.get(p["authorshipStatus"], "pending")
        key = p["plateKey"]
        fid, link = None, None
        m = re.fullmatch(r"(\d+)", key)
        if m and f"al-p{int(m[1]):03d}" in existing:
            fid, link = fund_link(existing[f"al-p{int(m[1]):03d}"])
        stone, note = PARIS_STONE.get(key, (p.get("confirmedCreditOrSource"), None))
        stone = stone or p.get("confirmedCreditOrSource")
        plates.append({"k": key, "n": p["plateNumberLabel"], "t": p["printedTitle"], "part": f"v{p['volume']}", "sec": p["chapter"], "tp": p["correspondingTextPage"], "type": p["plateType"],
                       "img": {"t": "iiif", "s": p["iiifImageServiceUrl"], "w": p["pixelWidth"], "h": p["pixelHeight"], "page": p["heidelbergViewerUrl"], "lic": "Public Domain Mark 1.0"},
                       "au": {"status": st, "stone": stone, "role": None, "note": note, "basis": "подпись на камне подтверждена по источнику" if st != "pending" else "подпись на камне не прочитана: нужно увеличение"},
                       "fund": fid, "link": link})
    hc = json.loads((ROOT / "data/library/heidelberg-covers.json").read_text(encoding="utf-8"))
    covers = []
    for v, vol in hc["volumes"].items():
        for c in vol["covers"]:
            last = int(c["canvas"]) == vol["canvases"]
            covers.append({"label": ("Задняя сторона переплёта" if last else c["label"]) + f", том {v}", "part": f"v{v}", "img": {"t": "iiif", "s": c["s"], "w": c["w"], "h": c["h"], "page": c["viewer"], "lic": "Public Domain Mark 1.0"}})
    return {"id": "paris-dans-sa-splendeur", "covers": covers, "catalogue_author_note": "В каталоге библиотеки автором указан Armand Audiganne, иллюстратором Philippe Benoist; роли на отдельных планшах не выведены из этого.", "title": "Paris dans sa splendeur", "full_title": d["title"], "year": "1861", "year_note": "Год цифровой копии по каталогу Гейдельберга; в пакете указано 1861–1863, 1863 источником копии не подтверждён.", "imprint": d["publisherColophon"], "parts": parts, "plates": plates,
            "count_note": "Издатель: «Il y a cent Planches dans l’Ouvrage»; планша 60 bis совмещает нумерацию с текстом.",
            "source": {"name": "Universitätsbibliothek Heidelberg (IIIF)", "rights": "Public Domain Mark 1.0 по манифесту библиотеки"}}


def jersey(idx) -> dict:
    d = load("02_jersey_complete_album_reconstruction.json")
    plates = []
    for p in d["plates"]:
        gap = p["status"] != "digitized_verified"
        w, h = dims(p.get("pixelDimensions"))
        fid, link = fund_link(idx.get(p.get("commonsPageId"))) if not gap else (None, None)
        thumb = None if gap else commons_img(re.sub(r"/thumb/(\w/\w\w)/([^/]+)/.*", r"/\1/\2", p["thumbUrl"].replace("thumb.wikimedia.org", "upload.wikimedia.org")), p["commonsUrl"], w, h, p.get("license"))
        plates.append({"k": str(p["plateNumber"]), "n": f"Планша {p['plateNumber']}", "t": "Планша не найдена в открытой оцифровке Commons" if gap else p["printedCaption"], "part": "main", "sec": p["section"], "tp": None, "type": "lithograph_plate",
                       "img": thumb, "gap": gap,
                       "au": {"status": "unknown" if gap else "pending", "drawer": None if gap else p["drawer"], "stone": None, "role": None, "basis": "роспись камней по листам не прочитана; в альбоме работали несколько литографов" if not gap else "листа нет"},
                       "fund": fid, "link": link})
    return {"id": "jersey", "title": "Album de l'Île de Jersey", "full_title": d["title"], "year": d["year"], "imprint": d["publisherImprint"], "parts": [{"id": "main", "label": "Альбом, 25 планш по описи", "plates": 25}], "plates": plates,
            "count_note": "Найдено 20 из 25 планш; № 21–25 в открытой оцифровке не обнаружены. Их содержание не восстанавливается по догадке.",
            "source": {"name": "Wikimedia Commons", "rights": "Public domain (по странице файла Commons)"}}


def bretagne(idx) -> dict:
    d = load("05_bretagne_contemporaine_reconstruction.json")
    jersey_pids = {p["commonsPageId"] for p in load("02_jersey_complete_album_reconstruction.json")["plates"] if p.get("commonsPageId")}
    plates = []
    for i, p in enumerate(d["verifiedPlates"], 1):
        w, h = dims(p.get("pixelDimensions"))
        fid, link = fund_link(idx.get(p["commonsPageId"]))
        title = re.sub(r"^File:|\.(jpe?g)$", "", p["commonsTitle"], flags=re.I).replace("_", " ")
        plates.append({"k": str(i), "n": f"Файл {i}", "t": title, "part": re.sub(r"\W+", "-", p["department"].lower()).strip("-"), "sec": p["department"], "tp": None, "type": "lithograph_plate",
                       "img": commons_img(p.get("fullImageUrl"), p["commonsUrl"], w, h, p.get("license")),
                       "credit": {"uploader_or_photographer": p.get("commonsArtistMetadata"), "licence": p.get("license")},
                       "dup": bool(p.get("possibleDuplicateOfAnotherCommonsFile")) or p["commonsPageId"] in jersey_pids, "dup_of": "jersey" if p["commonsPageId"] in jersey_pids else None,
                       "au": {"status": "pending", "stone": None, "role": p.get("attributionClass"), "basis": "класс по метаданным Commons; поле Artist на Commons обозначает загрузившего, а не литографа"},
                       "fund": fid, "link": link})
    parts = [{"id": re.sub(r"\W+", "-", x["department"].lower()).strip("-"), "label": x["department"], "plates": x["canonicalPlates"]} for x in d["verifiedDepartmentCollation"]]
    return {"id": "bretagne-contemporaine", "title": "La Bretagne contemporaine", "full_title": d["title"], "year": d["year"], "imprint": d["publisherImprint"], "parts": parts, "plates": plates,
            "count_note": "По коллации 163 литографии и 1 карта (164; 165 в расширенных экземплярах). В открытой оцифровке найдено 45 файлов (42 уникальных листа), остальные отсутствуют. Две современные фотографии Витре исключены.",
            "source": {"name": "Wikimedia Commons", "rights": "лицензия указана у каждого файла; у CC BY-SA нужна подпись автора снимка"}}


def rome(idx) -> dict:
    d = load("04_rome_dans_sa_grandeur_reconstruction.json")
    plates = []
    for i, p in enumerate(d["openDigitizedPlatesVerified"], 1):
        fid, link = fund_link(idx.get(p["commonsPageId"]))
        plates.append({"k": str(i), "n": f"Файл {i}", "t": p["title"], "part": "open", "sec": p.get("volumeHypothesis"), "tp": None, "type": "lithograph_plate", "img": None, "page": p["commonsUrl"],
                       "au": {"status": "pending", "role": None, "basis": "том указан гипотезой"}, "fund": fid, "link": link})
    return {"id": "rome-dans-sa-grandeur", "title": "Rome dans sa grandeur", "full_title": d["title"], "year": d["year"], "imprint": d["publisherImprint"], "parts": [{"id": "open", "label": "Открытые листы Commons", "plates": len(plates)}], "plates": plates,
            "count_note": "Структура трёх томов известна только по оценке; состав и число планш не подтверждены. Показаны только открытые листы.",
            "source": {"name": "Wikimedia Commons", "rights": "Public domain (по странице файла Commons)"}}


def finish(a: dict) -> dict:
    for p in a["plates"]:
        p["slug"] = re.sub(r"[^0-9a-z]+", "-", p["k"].lower()).strip("-")
    return a


def main() -> int:
    idx = pid_index()
    OUT.mkdir(parents=True, exist_ok=True)
    albums = [finish(x) for x in (nice(idx), paris(idx), jersey(idx), bretagne(idx), rome(idx))]
    rows = []
    for a in albums:
        (OUT / f"{a['id']}.json").write_text(json.dumps(a, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        pl = a["plates"]
        rows.append({"id": a["id"], "title": a["title"], "full_title": a["full_title"], "year": a["year"], "plates": len(pl), "shown": sum(1 for p in pl if p.get("img")), "gaps": sum(1 for p in pl if p.get("gap")),
                     "pages": len(a.get("pages", [])), "parts": [{"id": x["id"], "label": x["label"], "plates": x["plates"]} for x in a["parts"]], "count_note": a["count_note"], "source": a["source"],
                     "linked": sum(1 for p in pl if p.get("fund")), "cover": next((c["img"] for c in a.get("covers", []) if c["label"].startswith("Титул")), None) or next((p["img"] for p in pl if p.get("img")), None)})
    (OUT / "index.json").write_text(json.dumps({"rule": "album membership is not authorship; gaps stay gaps; images are loaded from the holder on demand", "albums": rows}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for r in rows:
        print(r["id"], r["plates"], "shown", r["shown"], "gaps", r["gaps"], "pages", r["pages"], "linked", r["linked"])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
