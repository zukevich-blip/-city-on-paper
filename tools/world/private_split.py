# ruff: noqa: E501
"""Tier split for the Gemini research packages (v1.1).

Public repository  : converted, source-attributed data + bibliographic research + tools (no prices, no computed geometry).
PRIVATE_RESEARCH   : data/private/gemini-collector/ (gitignored; owner's disk / private storage only).

  split  : move private-tier files out of the tracked tree, redact auction fields from the Stage 1 catalogue,
           write the tracked manifest data/research/benoist/gemini-collector/PRIVATE_MANIFEST.json (name, SHA-256, size, reason).
  verify : CI-safe check. Manifest present; no private path tracked by git or missing from .gitignore; the redacted
           public file matches its recorded SHA-256; if the private copies are present locally, their SHA-256 must match.
"""
from __future__ import annotations

import hashlib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BASE = ROOT / "data/research/benoist/gemini-collector"
PRIVATE = ROOT / "data/private/gemini-collector"
MANIFEST = BASE / "PRIVATE_MANIFEST.json"
S1_CAT = BASE / "stage1/data/01_flagship_catalogue_raisonne_stage1.json"

MOVE = {
    "stage2/data/03_collector_market_verified_records.json":
        "auction/dealer price records (hammer prices, estimates, lots) quoted from third-party sale pages; owner rule: no unverified prices as facts",
    "stage2/data/02_historical_geometry_perspective_atlas.json":
        "computed coordinates/azimuths/focal estimates flagged isEstablishedFact=false; owner rule: no computed coordinates as facts",
    "stage1/data/03_benoist_complete_albums_and_editions.json":
        "album/edition sheet with auction estimates and hammer prices (estimate/realized fields)",
    "stage1/build-benoist-grand-collector-stage1.mjs": "generator with embedded auction price strings and sale-house texts",
    "stage2/build-benoist-deep-atlas.mjs": "generator with embedded auction records and computed-geometry (isEstablishedFact=false) blocks",
    "stage3/packages/benoist-complete-albums/07_verified_auction_lots_direct_urls.json": "auction/dealer lots with prices and direct lot URLs",
    "stage3/packages/benoist-complete-albums/08_geometry_dossiers_reproducible_math.json": "geometry dossiers: control points, vanishing lines, computed hypotheses (epistemicStatus=hypothesis)",
    "stage3/scripts/build-benoist-complete-albums.mjs": "generator with embedded auction records and geometry blocks",
    "stage4/packages/benoist-catalogue-raisonne/05_separate_research_packages_index.json": "index of the private market/geometry packages (names auction records)",
    "stage4/public/research-lab/benoist-catalogue-raisonne.json": "UI copy of the catalogue with market references",
    "stage4/scripts/build-benoist-catalogue-raisonne.mjs": "generator embedding market references",
    "stage4/evidence/pl65_three_states_proof.jpg": "evidence image (third-party reproduction; rights of Polona/BnF/Rijksmuseum scans not cleared for the public repository)",
    "stage4/evidence/nice_105_signatures_sheet_01.jpg": "evidence image (third-party reproduction; rights of Polona/BnF/Rijksmuseum scans not cleared for the public repository)",
    "stage4/evidence/nice_105_signatures_sheet_02.jpg": "evidence image (third-party reproduction; rights of Polona/BnF/Rijksmuseum scans not cleared for the public repository)",
    "stage4/evidence/nice_105_signatures_sheet_03.jpg": "evidence image (third-party reproduction; rights of Polona/BnF/Rijksmuseum scans not cleared for the public repository)",
    "stage4/evidence/nice_105_signatures_sheet_04.jpg": "evidence image (third-party reproduction; rights of Polona/BnF/Rijksmuseum scans not cleared for the public repository)",
    "stage4/evidence/nice_105_signatures_sheet_05.jpg": "evidence image (third-party reproduction; rights of Polona/BnF/Rijksmuseum scans not cleared for the public repository)",
}
REDACT_FIELD = "auctionAndAntiquarianRecords"
# top-level keys dropped from a public JSON (the untouched original goes to the private tier)
DROP_KEYS = {"stage3/packages/benoist-complete-albums/04_rome_dans_sa_grandeur_reconstruction.json": ["libraryAndAuctionEvidence", "totals"],
             "stage3/packages/benoist-complete-albums/05_bretagne_contemporaine_reconstruction.json": ["collationSources"]}
REDACT_MD = ["stage4/docs/01_BENOIST_CATALOGUE_RAISONNE_STAGE4_REPORT.md", "stage3/docs/benoist-complete-albums/01_BENOIST_COMPLETE_ALBUMS_STAGE3_REPORT.md", "stage1/01_BENOIST_GRAND_COLLECTOR_STAGE1_REPORT.md", "stage2/01_BENOIST_DEEP_ATLAS_STAGE2_REPORT.md"]
PRICE_LINE = re.compile(r"€|auction|аукцион|Sotheby|Tajan|Drouot|Christie|Osenat|lot\b|молоток", re.I)
MD_NOTE = "_[строка с ценами/оценками аукционов перенесена в приватный контур, см. PRIVATE_MANIFEST.json]_"


def sha(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def tracked(rel: str) -> bool:
    r = subprocess.run(["git", "ls-files", "--error-unmatch", rel], cwd=ROOT, capture_output=True)
    return r.returncode == 0


def ignored(rel: str) -> bool:
    return subprocess.run(["git", "check-ignore", "-q", rel], cwd=ROOT).returncode == 0


def strip_field(o):
    n = 0
    if isinstance(o, dict):
        for k in list(o):
            if k == REDACT_FIELD and o[k]:
                o[k] = []
                n += 1
            else:
                n += strip_field(o[k])
    elif isinstance(o, list):
        for v in o:
            n += strip_field(v)
    return n


def split() -> int:
    PRIVATE.mkdir(parents=True, exist_ok=True)
    old = json.loads(MANIFEST.read_text(encoding="utf-8")) if MANIFEST.exists() else {}
    entries = {e["path"]: e for e in old.get("private_files", [])}
    for rel, why in MOVE.items():
        src, dst = BASE / rel, PRIVATE / rel
        if src.exists():
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.move(str(src), str(dst))
        if dst.exists():
            entries[rel] = {"path": rel, "sha256": sha(dst), "bytes": dst.stat().st_size, "reason": why}
    red = {}
    if S1_CAT.exists():
        raw_sha = old.get("redacted_public_file", {}).get("original_sha256")
        data = json.loads(S1_CAT.read_text(encoding="utf-8"))
        priv_copy = PRIVATE / "stage1/data/01_flagship_catalogue_raisonne_stage1.original.json"
        if not raw_sha:  # first split: keep the untouched original privately
            priv_copy.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(S1_CAT, priv_copy)
            raw_sha = sha(priv_copy)
        n = strip_field(data)
        S1_CAT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
        red = {"path": "stage1/data/01_flagship_catalogue_raisonne_stage1.json", "removed_field": REDACT_FIELD,
               "records_cleared": n or old.get("redacted_public_file", {}).get("records_cleared", 0),
               "original_sha256": raw_sha, "public_sha256": sha(S1_CAT),
               "original_private_copy": "stage1/data/01_flagship_catalogue_raisonne_stage1.original.json"}
        if priv_copy.exists():
            entries[red["original_private_copy"]] = {"path": red["original_private_copy"], "sha256": sha(priv_copy), "bytes": priv_copy.stat().st_size,
                                                      "reason": "untouched Stage 1 catalogue including auction/antiquarian record text"}
    key_red = list(old.get("dropped_keys", []))
    for rel, keys in DROP_KEYS.items():
        pub = BASE / rel
        orig_rel = rel.replace(".json", ".original.json")
        rec = next((x for x in key_red if x["path"] == rel), None)
        if rec:
            if (PRIVATE / orig_rel).exists():
                entries[orig_rel] = {"path": orig_rel, "sha256": sha(PRIVATE / orig_rel), "bytes": (PRIVATE / orig_rel).stat().st_size, "reason": "untouched file incl. market/evidence blocks"}
            continue
        if not pub.exists():
            continue
        (PRIVATE / orig_rel).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(pub, PRIVATE / orig_rel)
        data = json.loads(pub.read_text(encoding="utf-8"))
        for k in keys:
            data.pop(k, None)
        pub.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
        key_red.append({"path": rel, "dropped": keys, "original_sha256": sha(PRIVATE / orig_rel), "public_sha256": sha(pub), "original_private_copy": orig_rel})
        entries[orig_rel] = {"path": orig_rel, "sha256": sha(PRIVATE / orig_rel), "bytes": (PRIVATE / orig_rel).stat().st_size, "reason": "untouched file incl. market/evidence blocks"}
    md_red = []
    for rel in REDACT_MD:
        pub = BASE / rel
        orig_rel = rel.replace(".md", ".original.md")
        recorded = next((x for x in old.get("redacted_reports", []) if x["path"] == rel), None)
        if recorded:
            md_red.append(recorded)
            if (PRIVATE / orig_rel).exists():
                entries[orig_rel] = {"path": orig_rel, "sha256": sha(PRIVATE / orig_rel), "bytes": (PRIVATE / orig_rel).stat().st_size, "reason": "untouched report incl. auction price lines"}
            continue
        if not pub.exists():
            continue
        (PRIVATE / orig_rel).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(pub, PRIVATE / orig_rel)
        lines = pub.read_text(encoding="utf-8").split("\n")
        n = sum(bool(PRICE_LINE.search(ln)) for ln in lines)
        pub.write_text("\n".join(MD_NOTE if PRICE_LINE.search(ln) else ln for ln in lines), encoding="utf-8")
        md_red.append({"path": rel, "lines_replaced": n, "original_sha256": sha(PRIVATE / orig_rel), "public_sha256": sha(pub), "original_private_copy": orig_rel})
        entries[orig_rel] = {"path": orig_rel, "sha256": sha(PRIVATE / orig_rel), "bytes": (PRIVATE / orig_rel).stat().st_size, "reason": "untouched report incl. auction price lines"}
    out = {"version": 1, "policy": "docs/consilium/PRIVATE_RESEARCH_20261129.md", "private_root": "data/private/gemini-collector/ (gitignored)",
           "private_files": sorted(entries.values(), key=lambda e: e["path"]), "redacted_public_file": red, "redacted_reports": md_red, "dropped_keys": key_red}
    MANIFEST.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"private files: {len(entries)}; redacted: {red.get('records_cleared')} record(s)")
    return 0


def verify() -> int:
    bad: list[str] = []
    if not MANIFEST.exists():
        print("FAIL no PRIVATE_MANIFEST.json")
        return 1
    m = json.loads(MANIFEST.read_text(encoding="utf-8"))
    for e in m["private_files"]:
        pub = "data/research/benoist/gemini-collector/" + e["path"]
        priv = "data/private/gemini-collector/" + e["path"]
        if (ROOT / pub).exists() and e["path"] in MOVE:
            bad.append(f"private-tier file still in public tree: {pub}")
        if tracked(pub) or tracked(priv):
            bad.append(f"private-tier file tracked by git: {e['path']}")
        if not ignored(priv):
            bad.append(f"not covered by .gitignore: {priv}")
        if (ROOT / priv).exists() and sha(ROOT / priv) != e["sha256"]:
            bad.append(f"private copy SHA-256 differs from manifest: {e['path']}")
    r = m.get("redacted_public_file") or {}
    if r:
        p = BASE / r["path"]
        if not p.exists() or sha(p) != r["public_sha256"]:
            bad.append("redacted public catalogue differs from recorded SHA-256")
        else:
            left: list[str] = []

            def walk(o):
                if isinstance(o, dict):
                    for k, v in o.items():
                        if k == REDACT_FIELD and v:
                            left.append(k)
                        walk(v)
                elif isinstance(o, list):
                    for v in o:
                        walk(v)

            walk(json.loads(p.read_text(encoding="utf-8")))
            if left:
                bad.append("auction text still present in public catalogue")
    for r3 in m.get("dropped_keys", []):
        p3 = BASE / r3["path"]
        if not p3.exists() or sha(p3) != r3["public_sha256"]:
            bad.append(f"public JSON with dropped keys changed: {r3['path']}")
        elif any(k in json.loads(p3.read_text(encoding="utf-8")) for k in r3["dropped"]):
            bad.append(f"dropped key present again: {r3['path']}")
    for r2 in m.get("redacted_reports", []):
        p2 = BASE / r2["path"]
        if not p2.exists() or sha(p2) != r2["public_sha256"] or PRICE_LINE.search(p2.read_text(encoding="utf-8").replace(MD_NOTE, "")):
            bad.append(f"report not redacted or changed: {r2['path']}")
    for b in bad:
        print("FAIL", b)
    print("OK" if not bad else f"{len(bad)} problem(s)")
    return 1 if bad else 0


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "verify"
    raise SystemExit(split() if mode == "split" else verify())
