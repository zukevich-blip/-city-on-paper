# ruff: noqa: E501
"""Time Machine data: one entry per SITE, with its eras in order (historic prints, related fund works, modern photographs).
Pairs come from poc/compare/pairs (already audited, honest alignment status is kept and shown); coordinates of the building come from
OpenStreetMap Nominatim (cached with its query and display name); camera positions are never mixed with the building position.
in: poc/compare/pairs/*.json, book/gallery.json, data/research/time/curation.json   out: book/time.json
Usage: python -m tools.world.build_time [--geocode]   (--geocode fills data/research/time/geocode.json; 1 request/s)"""
from __future__ import annotations

import json
import re
import subprocess
import sys
import time
import urllib.parse
import warnings
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PAIRS = ROOT / "poc/compare/pairs"
GEO = ROOT / "data/research/time/geocode.json"
CURATION = ROOT / "data/research/time/curation.json"
# site id -> (display name, city, regex over pair ids, regex over fund titles, Nominatim query, book place dossier, inside dossier)
SITES = {
    "madeleine": ("Церковь Мадлен", "Париж", r"^madeleine-(ph|benoist|barescut)", r"Madeleine", "Église de la Madeleine, Paris", "madeleine", "madeleine"),
    "madeleine-interior": ("Церковь Мадлен, интерьер", "Париж", r"^madeleine-pm", r"Int[ée]rieur de La Madeleine", "Église de la Madeleine, Paris", "madeleine", "madeleine"),
    "notre-dame": ("Нотр-Дам", "Париж", r"^notre[-_]dame", r"Notre-Dame", "Cathédrale Notre-Dame de Paris", "notre-dame", "notre-dame"),
    "louvre-colonnade": ("Колоннада Лувра", "Париж", r"^louvre", r"Colonnade du Louvre", "Musée du Louvre, Paris", "louvre-colonnade", None),
    "tuileries": ("Дворец Тюильри (утрачен)", "Париж", r"^tuileries", r"Tuileries", "Jardin des Tuileries, Paris", "tuileries", None),
    "palais-royal": ("Сад Пале-Рояль", "Париж", r"^palais-royal", r"Palais-Royal", "Jardin du Palais-Royal, Paris", "palais-royal", None),
    "pantheon": ("Пантеон", "Париж", r"^pantheon-rijks", r"Panth[ée]on", "Panthéon, Paris", None, "pantheon-paris"),
    "luxembourg": ("Люксембургский дворец", "Париж", r"^luxembourg", r"Luxembourg", "Palais du Luxembourg, Paris", None, None),
    "saint-sulpice": ("Сен-Сюльпис", "Париж", r"^saint_sulpice", r"Sulpice", "Église Saint-Sulpice, Paris", None, None),
    "bourse": ("Биржа (дворец Броньяр)", "Париж", r"^bourse", r"Bourse", "Palais Brongniart, Paris", None, None),
    "hotel-de-ville": ("Отель-де-Виль", "Париж", r"^hotel_de_ville", r"H[ôo]tel[- ]de[- ]Ville", "Hôtel de Ville, Paris", None, None),
    "porte-saint-denis": ("Ворота Сен-Дени", "Париж", r"^porte_saint_denis", r"Porte Saint-Denis|Saint-Denis", "Porte Saint-Denis, Paris", None, None),
    "bastille": ("Июльская колонна, Бастилия", "Париж", r"^bastille", r"Bastille|Colonne de Juillet", "Colonne de Juillet, Paris", None, None),
    "innocents": ("Фонтан Невинных", "Париж", r"^halles_innocents", r"Innocents", "Fontaine des Innocents, Paris", None, None),
    "chateau-eau": ("Шато-д'О, площадь Республики", "Париж", r"^chateau_eau", r"Ch[âa]teau d'Eau", "Place de la République, Paris", None, None),
    "rivoli": ("Улица Риволи", "Париж", r"^rivoli", r"Rivoli", "Rue de Rivoli, Paris", None, None),
    "vendome": ("Вандомская колонна", "Париж", r"^vendome", r"Vend[ôo]me", "Colonne Vendôme, Paris", None, None),
    "pont-royal": ("Вид с Королевского моста", "Париж", r"^pont_royal", r"Pont Royal", "Pont Royal, Paris", None, None),
    "eiffel": ("Эйфелева башня", "Париж", r"^paris-eiffel", r"Eiffel|Эйфел", "Tour Eiffel, Paris", None, None),
    "pantheon-rome": ("Пантеон в Риме", "Рим", r"^rome-pantheon", r"Panth[ée]on", "Pantheon, Rome, Italy", None, "pantheon-rome"),
    "ponte-vecchio": ("Понте-Веккьо", "Флоренция", r"^florence-ponte", r"Ponte Vecchio", "Ponte Vecchio, Firenze", None, None),
    "san-francesco-di-paola": ("Сан-Франческо-ди-Паола", "Неаполь", r"^naples-", r"Francesco di Paola", "Basilica di San Francesco di Paola, Napoli", None, None),
    "statue-of-liberty": ("Статуя Свободы", "Нью-Йорк", r"^new-york", r"Liberty", "Statue of Liberty, New York", None, None),
    "taj-mahal": ("Тадж-Махал", "Агра", r"^agra-", r"Taj Mahal", "Taj Mahal, Agra", None, None),
    "great-sphinx": ("Большой сфинкс", "Гиза", r"^giza-", r"Sphinx", "Sphinx, Giza, Egypt", None, None),
}


def year(s) -> int | None:
    m = re.search(r"\b(1[5-9]\d\d|20\d\d)\b", str(s or ""))
    return int(m[1]) if m else None


def geocode() -> None:
    g = json.loads(GEO.read_text(encoding="utf-8")) if GEO.exists() else {}
    for sid, s in SITES.items():
        if sid in g:
            continue
        q = s[4]
        u = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=" + urllib.parse.quote(q)
        r = subprocess.run(["curl", "-s", "-m", "30", "-A", "CityOnPaperMuseum/1.0 (private research)", u], capture_output=True, text=True).stdout
        try:
            d = json.loads(r)[0]
            g[sid] = {"lat": float(d["lat"]), "lon": float(d["lon"]), "query": q, "display": d["display_name"][:160], "source": u}
        except (ValueError, IndexError, KeyError):
            print("no geocode:", sid)
        time.sleep(1.2)
    GEO.write_text(json.dumps(g, ensure_ascii=False, indent=1), encoding="utf-8")


def apply_curation(generated: list[dict], curation: dict) -> list[dict]:
    """Keep explicit editorial order and metadata without dropping new generated frames."""
    augment = curation.get("augment", {})
    added = curation.get("add", [])
    existing = {site["id"] for site in generated}
    unknown = set(augment) - existing
    if unknown:
        raise ValueError(f"timeline curation: missing generated sites: {sorted(unknown)}")
    added_ids = [site["id"] for site in added]
    if existing.intersection(added_ids) or len(set(added_ids)) != len(added_ids):
        raise ValueError("timeline curation: duplicate site id")
    order = {"then": 0, "archive": 1, "now": 2}
    result = []
    for site in generated:
        if site["id"] not in augment:
            result.append(site)
            continue
        entry = augment[site["id"]]
        selected = entry["eras"]
        selected_by_image = {era["img"]: era for era in selected}
        if len(selected_by_image) != len(selected):
            raise ValueError(f"timeline curation: duplicate frame in {site['id']}")
        frames = list(selected)
        for era in site["eras"]:
            if era["img"] in selected_by_image:
                authored = selected_by_image[era["img"]]
                if era.get("rights") != authored.get("rights"):
                    raise ValueError(f"timeline curation: {site['id']} rights conflict for {era['img']}")
                if era.get("url") != authored.get("url"):
                    warnings.warn(f"timeline curation: {site['id']} url differs for {era['img']}", stacklevel=2)
                continue
            rank = order.get(era["kind"], 1)

            first = era.get("year")
            idx = len(frames)
            for index, frame in enumerate(frames):
                other = order.get(frame["kind"], 1)
                second = frame.get("year")
                if other > rank or (
                    other == rank and isinstance(first, int) and isinstance(second, int) and first < second
                ):
                    idx = index
                    break
            frames.insert(idx, era)
        result.append({**site, **entry, "eras": frames})
    return result + added


def main() -> int:
    if "--geocode" in sys.argv:
        geocode()
    geo = json.loads(GEO.read_text(encoding="utf-8")) if GEO.exists() else {}
    fund = json.loads((ROOT / "book/gallery.json").read_text(encoding="utf-8"))["works"]
    pairs = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in PAIRS.glob("*.json") if p.stem != "index"}
    out = []
    for sid, (name, city, prx, wrx, _q, place, inside) in SITES.items():
        eras, used, pids = [], set(), []
        for pid, p in sorted(pairs.items()):
            if not re.search(prx, pid) or not p.get("historic") or not p.get("photo"):
                continue
            pids.append(pid)
            h, ph = p["historic"], p["photo"]
            if h.get("file") and h["file"] not in used and (PAIRS / h["file"]).exists():
                used.add(h["file"])
                eras.append({"kind": "then", "pair": pid, "img": "../poc/compare/pairs/" + h["file"], "year": year(h.get("date")), "date": h.get("date"), "title": h.get("title"), "credit": h.get("credit"), "holder": h.get("holding"), "rights": h.get("rights"), "url": h.get("object_url")})
            f = ph.get("file") or ""
            f = f if (PAIRS / f).exists() else next((x.name for x in PAIRS.glob(f.rsplit(".", 1)[0] + "*.jpg")), "") if f else ""
            if f and f not in used:
                used.add(f)
                eras.append({"kind": "now", "pair": pid, "img": "../poc/compare/pairs/" + f, "year": year(ph.get("date")), "date": ph.get("date"), "title": ph.get("title"), "credit": ph.get("author"), "holder": ph.get("provider"), "rights": ph.get("license"), "url": ph.get("object_url") or ph.get("viewer_url"), "azimuth": ph.get("azimuth_deg"), "status": p.get("viewpoint_status") or p.get("status")})
        if not eras or not any(e["kind"] == "then" for e in eras):
            continue
        rel = [w["id"] for w in sorted(fund, key=lambda w: w["id"]) if re.search(wrx, w["to"], re.I) and (w["c"] in (city, None) or city != "Париж")][:10]
        eras.sort(key=lambda e: (e["kind"] == "now", e["year"] or 9999))
        out.append({"id": sid, "name": name, "city": city, "pairs": pids, "eras": eras, "related": rel, "geo": geo.get(sid), "place": place, "inside": inside})
    curation = json.loads(CURATION.read_text(encoding="utf-8"))
    out = apply_curation(out, curation)
    (ROOT / "book/time.json").write_text(json.dumps({"rule": "building position from OSM Nominatim; camera positions are never mixed with it; alignment status as in poc/compare", "sites": out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(len(out), [(s["id"], len(s["eras"]), len(s["related"])) for s in out])
    return 0


if __name__ == "__main__":
    sys.exit(main())
