# ruff: noqa: E501
"""The four things a collector keeps apart, one record per fund Benoist work (book/sheet-model.json):
  copy     the museum's physical/digital EXEMPLAR (holder, accession, record, rights, other copies of the same sheet)
  work     the WORK: title as printed, who is named in which role (as the source states), series and plate number (only if printed in the title), date as stated
  edition  the separate EDITION/issue: publisher/printer only where a role is stated; issue/version label unknown until sourced
  state    the impression STATE (before/with letters, coloured...): unknown unless a source says so; never guessed
  physical measured size (mm) and what was measured (sheet / image / plate), only from a sourced enrichment
Enrichment (Gemini import etc.) lives in data/collection/enrichment.json, keyed by fund id, and fills only these slots, each with its source.
in: book/gallery.json, book/benoist-sheets.json, book/sheet-places.json, data/collection/enrichment.json (optional)   out: book/sheet-model.json"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BOOK = ROOT / "book"
ENR = ROOT / "data/collection/enrichment.json"
SERIES_RX = re.compile(r"^(?P<series>[^()/]*?)\.?\s*\((?P<n>\d{1,3})\.?\)")
PUB = re.compile(r"[ée]diteur|publisher|verlag|издат", re.I)
PRN = re.compile(r"imprimeur|printer|druck|печатн", re.I)


def series_plate(title_original: str | None) -> tuple[str | None, int | None]:
    m = SERIES_RX.match((title_original or "").strip())
    if not m:
        return None, None
    s = m["series"].strip(" .")
    return (s or None), int(m["n"])


PUBLIC = ("institutional", "community", "institutional_by_review")


def public(c: dict) -> bool:
    """A claim reaches the public model only from a recognised source and not pending review; the rest stays in enrichment.json."""
    return c.get("source_credibility") in PUBLIC and not c.get("needs_review")


def src(c: dict) -> dict:
    return {"source_url": c["source_url"], "source_name": c["source_name"], "credibility": c["source_credibility"]}


def enrich(e: dict, x: dict) -> None:
    """Fill the slots from CLAIMS. Several sources are all kept; disagreement is shown as a conflict and the slot stays empty."""
    ph = e["physical"]
    ms = [{"basis": b, "height_mm": c["height_mm"], "width_mm": c["width_mm"], **src(c)} for b, cs in (x.get("physical") or {}).items() for c in cs if public(c)]
    ph["measurements"] = ms
    ph["conflict"] = [c.split(":")[1] for c in x.get("conflicts", []) if c.startswith("physical:")]
    bases = {m["basis"] for m in ms}
    if len(ms) >= 1 and len(bases) == 1 and not ph["conflict"] and len({(m["height_mm"], m["width_mm"]) for m in ms}) == 1:
        m = ms[0]
        ph.update({"height_mm": m["height_mm"], "width_mm": m["width_mm"], "measured": m["basis"], "basis": m["basis"], "source_url": m["source_url"]})
    st = [c for c in x.get("state", []) if public(c)]
    e["state"]["claims"] = [{"label": c["label"], **src(c)} for c in st]
    e["state"]["conflict"] = "state" in x.get("conflicts", [])
    if st and not e["state"]["conflict"]:
        e["state"].update({"label": st[0]["label"], "basis": "источник", "source_url": st[0]["source_url"]})
    ed = [c for c in x.get("edition", []) if public(c)]
    e["edition"]["claims"] = [{"publisher": c.get("publisher"), "printer": c.get("printer"), "issue": c.get("issue"), **src(c)} for c in ed]
    e["edition"]["conflict"] = "edition" in x.get("conflicts", [])
    if ed and not e["edition"]["conflict"]:
        e["edition"].update({"publishers": sorted({c["publisher"] for c in ed if c.get("publisher")}), "printers": sorted({c["printer"] for c in ed if c.get("printer")}), "issue": next((c["issue"] for c in ed if c.get("issue")), None), "basis": "источник", "source_url": ed[0]["source_url"]})
    e["work"]["conflicts"] = [c.split(":")[1] for c in x.get("conflicts", []) if c.startswith("work:")]
    for slot, key in (("series", "series"), ("plate_no", "plate_no"), ("date", "date_text")):
        cs = [c for c in (x.get("work") or {}).get(slot, []) if public(c)]
        if cs and slot not in e["work"]["conflicts"] and e["work"].get(key) in (None, ""):
            e["work"][key] = cs[0]["value"]
            e["work"][{"series": "series_basis", "plate_no": "plate_basis", "date": "date_basis"}[slot]] = "источник: " + cs[0]["source_name"]
        elif cs and slot in e["work"]["conflicts"]:
            e["work"].setdefault("claims", {})[slot] = [{"value": c["value"], **src(c)} for c in cs]
    ins = [c for c in (x.get("work") or {}).get("inscription", []) if public(c)]
    e["work"]["inscriptions"] = [{"text": c["value"], **src(c)} for c in ins]
    e["refs"] = [{"ref": c["ref"], **src(c)} for c in x.get("refs", []) if public(c)]


def main() -> int:
    G = json.loads((BOOK / "gallery.json").read_text(encoding="utf-8"))["works"]
    sheets = {"bs-" + s["id"]: s for s in json.loads((BOOK / "benoist-sheets.json").read_text(encoding="utf-8"))["sheets"]}
    sp = json.loads((BOOK / "sheet-places.json").read_text(encoding="utf-8"))["sheets"]
    enr = json.loads(ENR.read_text(encoding="utf-8")) if ENR.exists() else {}
    out = {}
    for w in G:
        if w["set"] != "benoist":
            continue
        s = sheets.get(w["id"])
        roles = w["at"]["roles"]
        series, plate = series_plate((s or {}).get("title_original"))
        creators = [{"name": c["name"], "role": c["role_ru"]} for c in (s or {}).get("creators", [])] or [{"name": n, "role": r} for n, r in roles]
        pubs = [c["name"] for c in creators if c["role"] and PUB.search(c["role"])]
        prn = [c["name"] for c in creators if c["role"] and PRN.search(c["role"])]
        place = sp.get(w["id"][3:], {}).get("place") if s else None
        e = {
            "copy": {"holder": w["m"], "accession": w["n"], "record_url": w["u"], "rights": w["r"], "image": w["i"], "digital_copy_by": w["at"]["dig"],
                     "other_copies": [{"accession": m["accession"], "record_url": m["record_url"]} for m in (s or {}).get("impressions", [])], "status": w["at"]["st"]},
            "work": {"title": w["to"], "title_ru": w["t"], "creators": creators, "after_another_artist": w["at"]["after"], "person": w["at"]["bn"],
                     "series": series, "plate_no": plate, "plate_basis": "число в скобках в названии записи музея" if plate else None,
                     "date_text": w.get("d"), "date_basis": "запись источника" if w.get("d") else None, "technique": (s or {}).get("technique"), "place_id": (place or {}).get("id") if isinstance(place, dict) else None},
            "edition": {"publishers": pubs, "printers": prn, "issue": None, "basis": "роль названа в записи" if (pubs or prn) else None, "claims": [], "conflict": False},
            "state": {"label": None, "basis": None, "claims": [], "conflict": False},
            "physical": {"height_mm": None, "width_mm": None, "measured": None, "basis": None, "source_url": None, "measurements": [], "conflict": []},
            "refs": [],
        }
        enrich(e, enr.get(w["id"]) or {})
        out[w["id"]] = e
    (BOOK / "sheet-model.json").write_text(json.dumps({"rule": "copy / work / edition / state / physical are kept apart; unknown stays null; enrichment fills a slot only with its own source", "works": out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    n_pl = sum(1 for e in out.values() if e["work"]["plate_no"])
    print(len(out), "works;", n_pl, "with a printed plate number;", sum(1 for e in out.values() if e["edition"]["publishers"]), "with a stated publisher")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
