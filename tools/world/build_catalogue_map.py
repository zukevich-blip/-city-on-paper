# ruff: noqa: E501
"""Correspondence table between the scientific catalogue (Stage 4 corrective patch) and the museum's existing identifiers (v1.3).

in : data/research/benoist/gemini-collector/stage4/packages/benoist-catalogue-raisonne/04_master_canonical_works_and_cross_album_graph.json
     book/gallery.json (fund), book/library/*.json
out: book/catalogue/id-map.json

Rules: the fund is never replaced or renumbered; no existing id (bs-, gm-, cv-, oa-, al-p…, lib:<album>:<key>) changes. The map only points from a
canonical work to the existing ids that already show it. Matches are by evidence (same Commons file title, same museum node, same album and plate
number), never by guess. `quality` lists the data defects found in the package so the catalogue page can say what is not established.
"""
from __future__ import annotations

import json
import re
import urllib.parse
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
S4 = ROOT / "data/research/benoist/gemini-collector/stage4/packages/benoist-catalogue-raisonne"
ALBUM_LIB = {"album-paris-dans-sa-splendeur-1861": "paris-dans-sa-splendeur", "album-nice-et-savoie-1864": "nice-et-savoie", "album-jersey-1870": "jersey",
             "album-bretagne-contemporaine-1865": "bretagne-contemporaine", "album-rome-dans-sa-grandeur-1870": "rome-dans-sa-grandeur"}


def commons_title(url: str | None) -> str | None:
    m = re.search(r"/File:([^?#]+)", url or "")
    return urllib.parse.unquote(m[1]).replace("_", " ").lower() if m else None


def main() -> int:
    m = json.loads((S4 / "04_master_canonical_works_and_cross_album_graph.json").read_text(encoding="utf-8"))
    works, specs, links = m["canonicalWorks"], m["museumSpecimens"], m["crossAlbumLinks"]
    fund = {w["id"]: w for w in json.loads((ROOT / "book/gallery.json").read_text(encoding="utf-8"))["works"]}
    by_title: dict[str, list[str]] = defaultdict(list)
    for w in fund.values():
        t = commons_title(w.get("u"))
        if t:
            by_title[t].append(w["id"])
    lib = {a: json.loads((ROOT / f"book/library/{a}.json").read_text(encoding="utf-8")) for a in ALBUM_LIB.values()}
    lib_idx = {a: {p["k"]: p for p in L["plates"]} for a, L in lib.items()}
    ent: dict[str, dict] = {}
    for w in works:
        cid = w["canonicalWorkId"]
        rec = {"fund": [], "library": None, "specimens": [], "basis": []}
        # 1. album + plate number
        mm = re.fullmatch(r"BEN-(PDS|NS|JRS)-(?:PL|MAP)-(\d+)(bis)?", cid)
        if mm:
            a = {"PDS": "paris-dans-sa-splendeur", "NS": "nice-et-savoie", "JRS": "jersey"}[mm[1]]
            k = str(int(mm[2])) + (" bis" if mm[3] else "")
            if k in lib_idx[a]:
                p = lib_idx[a][k]
                rec["library"] = {"album": a, "key": k, "route": f"#/library/{a}/{p['slug']}" if a != "nice-et-savoie" else None, "lib_id": f"lib:{a}:{k}"}
                rec["basis"].append("album+plate number")
                if p.get("fund"):
                    rec["fund"].append(p["fund"])
        # 2. same Commons file
        t = commons_title(w.get("primaryDigitalRef"))
        if t:
            for fid in by_title.get(t, []):
                if fid not in rec["fund"]:
                    rec["fund"].append(fid)
                    rec["basis"].append("same Commons file")
        # 2b. same Commons file already shown in a library album
        if t and not rec["library"]:
            for a, L in lib.items():
                for p in L["plates"]:
                    if p.get("img") and commons_title(p["img"].get("page")) == t:
                        rec["library"] = {"album": a, "key": p["k"], "route": f"#/library/{a}/{p['slug']}" if a != "nice-et-savoie" else None, "lib_id": f"lib:{a}:{p['k']}"}
                        rec["basis"].append("same Commons file in library")
        # 3. museum node
        ms = re.fullmatch(r"BEN-S1-([A-Z]+)-(.+)", cid)
        if ms:
            key = f"{ms[1].lower()}-{ms[2]}"
            for pre in ("bs-", "gm-", "oa-", "ms-", "cv-"):
                if pre + key in fund and pre + key not in rec["fund"]:
                    rec["fund"].append(pre + key)
                    rec["basis"].append("stage1 record id")
        ent[cid] = rec
    for s in specs:
        cid = s["canonicalWorkId"]
        if cid in ent:
            ent[cid]["specimens"].append(s["specimenId"])
            sid = s.get("stage1RecordId")
            if sid:
                for pre in ("bs-", "gm-", "oa-"):
                    if pre + sid in fund and pre + sid not in ent[cid]["fund"]:
                        ent[cid]["fund"].append(pre + sid)
                        ent[cid]["basis"].append("specimen stage1 record id")
    acc = defaultdict(list)
    for w in fund.values():
        if w.get("n"):
            acc[re.sub(r"\W+", "", str(w["n"]).lower())].append(w["id"])
    for s_ in specs:
        cid = s_["canonicalWorkId"]
        key = re.sub(r"\W+", "", str(s_.get("inventoryNumber") or "").split(" (")[0].lower())
        if cid in ent and key and key in acc:
            for fid in acc[key]:
                if fid not in ent[cid]["fund"]:
                    ent[cid]["fund"].append(fid)
                    ent[cid]["basis"].append("specimen accession = fund accession")
    spec_of = {s_["canonicalWorkId"]: s_ for s_ in specs}
    wk = {w["canonicalWorkId"]: w for w in works}
    for cid, rec in ent.items():
        rec["status"] = "matched" if rec["fund"] or rec["library"] else "catalogue_only"
        if rec["status"] == "catalogue_only":
            w, sp = wk[cid], spec_of.get(cid)
            if w["entityType"] == "original_drawing":
                why = "original_drawing_not_in_fund"
            elif w["entityType"] == "reissue_or_edition_variant":
                why = "edition_or_stone_variant_not_a_separate_sheet"
            elif sp and re.search(r"victoria|v&a|metropolitan|met\b", sp["institution"], re.I):
                why = "museum_item_not_in_fund_licence_or_rights_unverified"
            elif "commons.wikimedia.org" in (w.get("primaryDigitalRef") or ""):
                why = "commons_file_not_in_fund_needs_licence_and_author_check"
            elif sp:
                why = "museum_specimen_not_in_fund"
            else:
                why = "no_digital_copy_in_fund"
            rec["why_not_matched"] = why
    for rec in ent.values():
        rec.setdefault("why_not_matched", None)
        rec["status"] = "matched" if rec["fund"] or (rec["library"] and rec["library"]["lib_id"]) else "catalogue_only"
    reverse: dict[str, list[str]] = defaultdict(list)
    for cid, rec in ent.items():
        for fid in rec["fund"]:
            reverse[fid].append(cid)
    # package defects (GPT review + ours), counted from the data
    dig = Counter(w.get("primaryDigitalRef") for w in works if w.get("primaryDigitalRef"))
    quality = {
        "duplicate_digital_sources": [{"ref": k, "works": [w["canonicalWorkId"] for w in works if w.get("primaryDigitalRef") == k]} for k, v in dig.items() if v > 1],
        "works_without_direct_image_url": [w["canonicalWorkId"] for w in works if not w.get("iiifFullUrl")],
        "specimens_without_iiif_or_highres": [s["specimenId"] for s in specs if not s.get("iiifManifestUrl") and not s.get("highResImageUrl")],
        "specimens_without_licence": [s["specimenId"] for s in specs if not s.get("license")],
        "stone_reuse_edges": [{"edge": e["edgeId"], "package_type": e["edgeType"], "typed_as": "stone_reuse_hypothesis", "status": "unconfirmed", "basis": "title similarity" if "title_evidence" not in e["edgeType"] else "strong title evidence, stone overlay not done"}
                              for e in links if "reemploi" in e["edgeType"]],
    }
    roche = [w for w in works if "roche aux f" in w["title"].lower()]
    corrections = []
    for w in roche:
        t = w["title"].lower()
        if "dessin" in t and w["entityType"] == "lithograph_plate":
            corrections.append({"work": w["canonicalWorkId"], "field": "entityType", "package": w["entityType"], "proposed": "original_drawing", "reason": "the file title says «dessin»; the drawing is also catalogued as BEN-BC-DRAW-ROCHE-AUX-FEES, so one drawing is classified twice (as drawing and as lithograph)", "status": "proposed, not applied"})
    quality["classification_corrections"] = corrections
    out = {"rule": "points from canonical works to existing ids only; the fund is not replaced; personal collections keep their keys", "counts": {
        "canonical_works": len(works), "matched": sum(1 for r in ent.values() if r["status"] == "matched"), "catalogue_only": sum(1 for r in ent.values() if r["status"] == "catalogue_only"),
        "unmatched_by_reason": dict(Counter(r["why_not_matched"] for r in ent.values() if r["why_not_matched"])), "fund_ids_pointed_at": len(reverse), "fund_ids_with_several_works": sum(1 for v in reverse.values() if len(v) > 1)},
        "works": ent, "reverse": dict(reverse), "quality": quality}
    (ROOT / "book/catalogue").mkdir(exist_ok=True)
    (ROOT / "book/catalogue/id-map.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(out["counts"], {k: len(v) for k, v in quality.items()})
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
