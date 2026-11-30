# ruff: noqa: E501
"""Catalogue entities kept apart (v1.3): work, drawing, stone, edition (book + place in it), museum specimen.

in : Stage 4 corrective patch, file 04 (canonical works, book appearances, museum specimens, cross-album links)
out: book/catalogue/entities.json

A «work» is the composition as lithographed for a plate; a «drawing» is an original drawing; a «stone» is a lithographic stone (the package establishes two
stones only for plate 65; elsewhere the stone is unknown and not invented); an «edition» is a book and the place of a plate in it; a «specimen» is a physical
sheet in a collection with its own accession number, rights and state. Stone reuse (réemploi) is a typed hypothesis, never a fact.
"""
from __future__ import annotations

import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
S4 = ROOT / "data/research/benoist/gemini-collector/stage4/packages/benoist-catalogue-raisonne"


def main() -> int:
    m = json.loads((S4 / "04_master_canonical_works_and_cross_album_graph.json").read_text(encoding="utf-8"))
    works, specs, apps, links, albums = m["canonicalWorks"], m["museumSpecimens"], m["bookAppearances"], m["crossAlbumLinks"], m["albums"]
    stone_ids = {w["canonicalWorkId"] for w in works if w["entityType"] == "reissue_or_edition_variant"}
    out: dict = {"rule": "work / drawing / stone / edition / specimen are kept apart; unknown stays unknown; hypotheses are typed", "works": {}, "drawings": {}, "stones": {}, "editions": {}, "specimens": {}, "stone_reuse_hypotheses": []}
    for w in works:
        cid = w["canonicalWorkId"]
        row = {"title": w["title"], "type": w["entityType"], "album": w["primaryAlbumId"], "year": w["year"], "roles": w["roles"], "stone_inscription": w.get("verbatimStoneCredit"),
               "benoist": w["benoistParticipation"], "non_benoist": bool(w["isNonBenoistPlate"]), "digital": w.get("primaryDigitalRef")}
        if cid in stone_ids:
            out["stones"][cid] = {"work": cid.rsplit("-STONE-", 1)[0], "title": w["title"], "inscription": w.get("verbatimStoneCredit"), "status": "package_claim_not_verified_by_us"}
        elif w["entityType"] == "original_drawing":
            out["drawings"][cid] = row
        else:
            out["works"][cid] = row
    # plate 65: the only plate with two stones established by the package; the Heidelberg stone is read by us
    if "BEN-PDS-PL-065" in out["works"]:
        out["stones"]["BEN-PDS-PL-065-STONE-B-BACHELIER"] = {"work": "BEN-PDS-PL-065", "title": "Bibliothèque du Conservatoire des Arts et Métiers, камень B", "inscription": "Félix Benoist del. Bachelier lith. Fig. par Bayot.", "status": "read_by_us_on_heidelberg_scan"}
    for a in albums:
        out["editions"][a["albumId"]] = {"title": a["title"], "years": a["years"], "publisher": a["publisher"], "expected_plates": a.get("totalExpectedPlates"), "appearances": []}
    for ap in apps:
        out["editions"][ap["albumId"]]["appearances"].append({"volume": ap["volume"], "sequence": ap["sequenceInBook"], "printed_no": ap["printedPlateNumber"], "work": ap["canonicalWorkId"], "role": ap["appearanceRole"]})
    for s in specs:
        target = s["canonicalWorkId"]
        out["specimens"][s["specimenId"]] = {"institution": s["institution"], "accession": s["inventoryNumber"], "title": s["title"], "of_work": None if target in stone_ids else target, "of_stone": target if target in stone_ids else None,
                                              "url": s.get("digitalUrl"), "iiif": s.get("iiifManifestUrl"), "highres": s.get("highResImageUrl"), "licence": s.get("license")}
    for e in links:
        if "reemploi" in e["edgeType"]:
            out["stone_reuse_hypotheses"].append({"edge": e["edgeId"], "from": e["fromCanonicalWorkId"], "to": e["toCanonicalWorkId"], "typed_as": "stone_reuse_hypothesis", "status": "unconfirmed",
                                                 "basis": "strong title evidence, stone overlay not done" if "strong" in e["edgeType"] else "title similarity only"})
    out["counts"] = {k: len(v) for k, v in out.items() if isinstance(v, (dict, list))}
    out["counts"]["appearances"] = len(apps)
    out["counts"]["specimens_by_state"] = dict(Counter("with_licence" if s["licence"] else "without_licence" for s in out["specimens"].values()))
    (ROOT / "book/catalogue/entities.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(out["counts"])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
