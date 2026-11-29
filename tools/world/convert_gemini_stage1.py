# ruff: noqa: E501
"""Convert the Gemini Stage 1 catalogue (nested records) into flat records for tools.world.import_collection (see docs/handoff/GEMINI_COLLECTION_IMPORT_SPEC.md).
fund_id := claude1963MatchedId, kept only when it exists in book/gallery.json; the copy identity (accession / record URL) is re-checked by the importer.
Sizes are split by WHAT was measured: Oeuvre/image -> image, Montage/Support -> mount (a museum mount is NOT the sheet), sheet -> sheet. The converter does not import
dates (no field-level source in the package), auction prices or computed coordinates. Usage: python -m tools.world.convert_gemini_stage1 <stage1-dir> <out.json>"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

PAIR = re.compile(r"(Oeuvre|Œuvre|Montage(?: du mus[ée]e)?|Support|sheet|Sheet|image|Image|plate|Plate|Feuille|Trait carr[ée]|Cuvette)\s*-?\s*(Hauteur|Height)\s*([\d.,]+)\s*(cm|in|mm)?\s*;?\s*\1\s*-?\s*(Largeur|Width)\s*([\d.,]+)\s*(cm|in|mm)?", re.I)
# Paris Musées labels: Oeuvre = the work as measured by the museum (image area or sheet NOT stated -> "work"); Montage = mount; Feuille = sheet; Trait carré = image frame line; Cuvette = plate mark
BASIS = {"oeuvre": "work", "œuvre": "work", "image": "image", "trait carré": "image", "trait carre": "image", "montage": "mount", "support": "mount", "sheet": "sheet", "feuille": "sheet", "plate": "plate", "cuvette": "plate"}
UNIT = {"cm": 10.0, "in": 25.4, "mm": 1.0, None: 10.0}


def measurements(raw: str | None) -> list[tuple[str, float, float]]:
    out = []
    for m in PAIR.finditer(raw or ""):
        k = UNIT.get((m[4] or m[7] or "").lower() or None, 10.0)
        out.append((BASIS["montage" if m[1].lower().startswith("montage") else m[1].lower()], round(float(m[3].replace(",", ".")) * k, 1), round(float(m[6].replace(",", ".")) * k, 1)))
    return out


def convert(stage1: Path) -> list[dict]:
    d = json.loads((stage1 / "data/01_flagship_catalogue_raisonne_stage1.json").read_text(encoding="utf-8"))["records"]
    out = []
    for r in d:
        lic = r.get("licenseAndProvenance") or {}
        links = r.get("highResLinks") or {}
        ids = r.get("identifiers") or {}
        node = ids.get("parisMuseesNode")
        acc = f"node {node}" if node else ids.get("museumAccession")
        base = {"source_url": (r.get("dimensions") or {}).get("source") or links.get("pageUrl"), "source_name": lic.get("institution") or "Gemini Stage 1", "holder": lic.get("institution"),
                "accession": acc, "record_url": links.get("pageUrl"), "gemini_id": r["id"], "tier": r.get("tier")}
        if r.get("alreadyInClaude1963"):
            base["fund_id"] = r["claude1963MatchedId"]
            for basis, h, w in measurements((r.get("dimensions") or {}).get("rawDimensions")):
                out.append({**base, "dimension_basis": basis, "height_mm": h, "width_mm": w})
            pub = next((a["name"] for a in r.get("authorsAndRoles") or [] if re.search(r"éditeur|издатель", (a.get("role") or "").lower())), None)
            prn = next((a["name"] for a in r.get("authorsAndRoles") or [] if re.search(r"imprimeur|типограф", (a.get("role") or "").lower())), None)
            if pub or prn:  # one claim per source, so publisher and printer of the same record are not mistaken for conflicting statements
                out.append({**base, "publisher": pub, "printer": prn, "unverified_field": True})  # no field-level source for roles in the package: unverified claims
            ins = (r.get("inscriptions") or {}).get("titleInscription")
            if ins:
                out.append({**base, "inscription": ins})
        else:
            out.append({**base, "title": r["originalTitle"], "artist": r.get("primaryBenoist"), "credit": "; ".join(a.get("rawName", "") for a in r.get("authorsAndRoles") or []), "rights": lic.get("license"), "source_url": links.get("pageUrl") or base["source_url"]})
    return out


if __name__ == "__main__":
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    recs = convert(Path(sys.argv[1]))
    Path(sys.argv[2]).write_text(json.dumps({"records": recs}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(len(recs), "flat records")
