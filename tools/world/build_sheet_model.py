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
PUB = re.compile(r"[ée]diteur|publisher|verlag", re.I)
PRN = re.compile(r"imprimeur|printer|druck", re.I)


def series_plate(title_original: str | None) -> tuple[str | None, int | None]:
    m = SERIES_RX.match((title_original or "").strip())
    if not m:
        return None, None
    s = m["series"].strip(" .")
    return (s or None), int(m["n"])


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
            "edition": {"publishers": pubs, "printers": prn, "issue": None, "basis": "роль названа в записи" if (pubs or prn) else None},
            "state": {"label": None, "basis": None},
            "physical": {"height_mm": None, "width_mm": None, "measured": None, "basis": None, "source_url": None},
            "refs": [],
        }
        for k, v in (enr.get(w["id"]) or {}).items():  # sourced enrichment only; each value carries its own source
            if k in ("physical", "state", "edition") and isinstance(v, dict) and v.get("source_url"):
                e[k].update({kk: vv for kk, vv in v.items() if vv is not None})
            elif k == "refs":
                e["refs"] = v
            elif k == "work" and isinstance(v, dict):
                e["work"].update({kk: vv for kk, vv in v.items() if kk in ("date_text", "date_basis", "series", "plate_no", "plate_basis") and vv is not None})
        out[w["id"]] = e
    (BOOK / "sheet-model.json").write_text(json.dumps({"rule": "copy / work / edition / state / physical are kept apart; unknown stays null; enrichment fills a slot only with its own source", "works": out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    n_pl = sum(1 for e in out.values() if e["work"]["plate_no"])
    print(len(out), "works;", n_pl, "with a printed plate number;", sum(1 for e in out.values() if e["edition"]["publishers"]), "with a stated publisher")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
