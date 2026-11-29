# ruff: noqa: E501
"""Controlled import of the Gemini collector research (enrichments, candidates, albums, dossiers). Nothing is trusted: every record is checked, then
ACCEPTED (enrichment of an existing fund work / clean candidate), or QUARANTINED with the reasons. The fund (book/gallery.json) is never edited here.

Checks: source (https URL, a named source), size (unit-normalised to mm, 40-1200 mm, aspect compared with our image), person (Guillaume-Philippe and bare
«Benoist» are not Philippe/Félix), date (4-digit year, 1830-1905 for Benoist works), duplicates (record URL, accession, normalised title+holder, within the
archive and against the fund), rights (candidates need an open-licence marker), and the four entities are kept apart: a size describes ONE thing
(sheet/image/plate), a state describes the IMPRESSION, an edition describes the issue, a copy is the holder's exemplar.
Usage: python -m tools.world.import_collection <file-or-dir> [--out data/collection]"""
from __future__ import annotations

import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from tools.world.attribution import benoist_person  # noqa: E402

KEYS_ID = ("fund_id", "target_id", "work_id", "id")
BASIS = {"sheet": "sheet", "feuille": "sheet", "blatt": "sheet", "image": "image", "à vue": "image", "subject": "image", "plate": "plate", "cuvette": "plate", "plattenrand": "plate", "platemark": "plate"}
OPEN = re.compile(r"cc0|public domain|domaine public|no known|pdm|cc by|open access|etalab|licence ouverte", re.I)


def norm(s: str) -> str:
    s = re.sub(r"[^\w\s]", " ", (s or "").lower())
    return re.sub(r"\s+", " ", s).strip()


def parse_dims(rec: dict) -> tuple[float | None, float | None, str | None]:
    """-> (height_mm, width_mm, reason-or-None)."""
    h, w = rec.get("height_mm"), rec.get("width_mm")
    if h is None and w is None:
        txt = str(rec.get("dimensions") or rec.get("size") or "")
        m = re.search(r"(\d+[.,]?\d*)\s*[x×х]\s*(\d+[.,]?\d*)\s*(mm|cm|in|inch|мм|см)?", txt, re.I)
        if not m:
            return None, None, None if not txt else "dimensions_unparsed"
        a, b = (float(m[1].replace(",", ".")), float(m[2].replace(",", ".")))
        u = (m[3] or "mm").lower()
        k = 10 if u in ("cm", "см") else 25.4 if u in ("in", "inch") else 1
        h, w = a * k, b * k  # museums print height x width; width x height is flagged by the aspect check
    try:
        h, w = float(h), float(w)
    except (TypeError, ValueError):
        return None, None, "dimensions_not_numbers"
    if not (40 <= h <= 1200 and 40 <= w <= 1200):
        return None, None, "dimensions_implausible"
    return round(h, 1), round(w, 1), None


def year_of(s) -> int | None:
    m = re.search(r"\b(1[5-9]\d\d|20\d\d)\b", str(s or ""))
    return int(m[1]) if m else None


def run(src: Path, out: Path) -> dict:
    fund = {w["id"]: w for w in json.loads((ROOT / "book/gallery.json").read_text(encoding="utf-8"))["works"]}
    by_url = {w["u"].rstrip("/"): w["id"] for w in fund.values()}
    by_acc = {norm(w["n"]) + "|" + norm(w["m"]): w["id"] for w in fund.values()}
    by_title = {norm(w["to"]) + "|" + norm(w["m"]): w["id"] for w in fund.values()}
    recs: list[dict] = []
    files = sorted(src.glob("**/*.json")) if src.is_dir() else [src]
    for f in files:
        d = json.loads(f.read_text(encoding="utf-8"))
        items = d if isinstance(d, list) else next((v for k, v in d.items() if isinstance(v, list) and k in ("records", "items", "enrichments", "works")), [])
        for r in items:
            if isinstance(r, dict):
                recs.append({**r, "_file": f.name})
    acc, quar, cands = {}, [], []
    seen_url: dict[str, str] = {}
    for r in recs:
        why: list[str] = []
        url = str(r.get("source_url") or r.get("url") or "")
        if not re.match(r"https://[\w.-]+\.[a-z]{2,}/", url):
            why.append("no_https_source_url")
        if not (r.get("source_name") or r.get("holder") or r.get("source")):
            why.append("no_named_source")
        tid = next((r[k] for k in KEYS_ID if r.get(k)), None)
        target = fund.get(tid) if tid else None
        kind = "enrichment" if target else "candidate"
        if tid and not target:
            why.append("fund_id_not_found")
        creds = " ".join(str(r.get(k) or "") for k in ("artist", "credit", "creators", "author"))
        person = benoist_person(creds + " " + str(r.get("title") or ""))
        if person == "guillaume":
            why.append("other_person_guillaume_philippe_benoist")
        elif person == "unspecified" and kind == "candidate":
            why.append("benoist_surname_without_first_name")
        h, w, dwhy = parse_dims(r)
        if dwhy:
            why.append(dwhy)
        basis = BASIS.get(str(r.get("dimension_basis") or r.get("measured") or "").lower().strip())
        if (h or w) and not basis:
            why.append("dimension_basis_missing_sheet_image_or_plate")
        if h and w and target and target["w"] and target["h"]:
            ratio = (h / w) / (target["h"] / target["w"])
            if not 0.75 <= ratio <= 1.33 and basis != "sheet":
                why.append(f"aspect_mismatch_with_our_image_{ratio:.2f}")
        y = year_of(r.get("date") or r.get("date_text"))
        if (r.get("date") or r.get("date_text")) and (y is None or not 1830 <= y <= 1905):
            why.append("date_outside_1830_1905_or_unparsed")
        title_key = norm(str(r.get("title") or "")) + "|" + norm(str(r.get("holder") or r.get("source_name") or ""))
        if kind == "candidate":
            u = url.rstrip("/")
            dup = by_url.get(u) or by_acc.get(norm(str(r.get("accession") or "")) + "|" + norm(str(r.get("holder") or ""))) or by_title.get(title_key)
            if dup:
                why.append(f"duplicate_of_fund:{dup}")
            if u in seen_url:
                why.append(f"duplicate_in_archive:{seen_url[u]}")
            seen_url.setdefault(u, str(r.get("title") or "")[:40])
            if not OPEN.search(str(r.get("rights") or r.get("licence") or "")):
                why.append("no_open_licence_marker")
        rec = {k: v for k, v in r.items() if not k.startswith("_")}
        rec["_file"] = r["_file"]
        if why:
            quar.append({"record": rec, "kind": kind, "reasons": why})
            continue
        if kind == "candidate":
            cands.append({"record": rec, "person": person, "year": y})
            continue
        e = acc.setdefault(tid, {})
        src_ = {"source_url": url, "source_name": str(r.get("source_name") or r.get("holder") or r.get("source")), "confidence": r.get("confidence")}
        if h and w:
            e["physical"] = {"height_mm": h, "width_mm": w, "measured": basis, "basis": basis, **src_}
        if r.get("state") or r.get("impression_state"):
            e["state"] = {"label": str(r.get("state") or r.get("impression_state")), "basis": "источник", **src_}
        if r.get("publisher") or r.get("printer") or r.get("edition"):
            e["edition"] = {"publishers": [r["publisher"]] if r.get("publisher") else [], "printers": [r["printer"]] if r.get("printer") else [], "issue": r.get("edition"), "basis": "источник", **src_}
        if r.get("series") or r.get("plate_no") or (y and r.get("date")):
            e["work"] = {k: v for k, v in {"series": r.get("series"), "plate_no": r.get("plate_no"), "plate_basis": "источник" if r.get("plate_no") else None, "date_text": r.get("date"), "date_basis": "источник" if r.get("date") else None}.items() if v is not None}
        if r.get("catalogue_refs") or r.get("refs"):
            e["refs"] = [{"ref": x, **src_} for x in (r.get("catalogue_refs") or r.get("refs"))]
    out.mkdir(parents=True, exist_ok=True)
    (out / "enrichment.json").write_text(json.dumps(acc, ensure_ascii=False, indent=1), encoding="utf-8")
    (out / "quarantine.json").write_text(json.dumps(quar, ensure_ascii=False, indent=1), encoding="utf-8")
    (out / "candidates.json").write_text(json.dumps(cands, ensure_ascii=False, indent=1), encoding="utf-8")
    rep = {"records": len(recs), "enriched_works": len(acc), "candidates_clean": len(cands), "quarantined": len(quar), "reasons": Counter(x.split(":")[0] for q in quar for x in q["reasons"]).most_common(),
           "with_physical": sum(1 for e in acc.values() if "physical" in e)}
    (out / "import-report.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding="utf-8")
    return rep


if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    o = Path(sys.argv[sys.argv.index("--out") + 1]) if "--out" in sys.argv else ROOT / "data/collection"
    if not a:
        raise SystemExit(__doc__)
    print(json.dumps(run(Path(a[0]), o), ensure_ascii=False, indent=1))
