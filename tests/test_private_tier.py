# ruff: noqa: E501
"""v1.1: Gemini research tiering. Private-tier files (prices, computed geometry) must not be in git or the public build."""
import json
import subprocess
from pathlib import Path

from tools.world import private_split

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / "data/research/benoist/gemini-collector"


def test_private_tier_verify_passes():
    assert private_split.verify() == 0


def test_no_price_fields_left_in_tracked_gemini_files():
    out = subprocess.run(["git", "ls-files", "data/research/benoist/gemini-collector", "data/collection"], cwd=ROOT, capture_output=True, text=True).stdout.split()
    banned = ("realizedPrice", "estimateLow", "askingPrice", "lotNumber", "\"realized\"", "\"estimate\"", "Drouot", "adjugé")
    hits = []
    for rel in out:
        p = ROOT / rel
        if p.suffix in (".json", ".md", ".mjs") and p.exists():
            txt = p.read_text(encoding="utf-8", errors="ignore")
            # generators (.mjs) embed the sale texts too, so they are private-tier as well
            if any(b in txt for b in banned):
                hits.append(rel)
            if p.suffix == ".md" and "€" in txt:
                hits.append(rel + " (€)")
    assert not hits, hits


def test_public_build_excludes_research_and_private():
    src = (ROOT / "tools/release/build_public_site.py").read_text(encoding="utf-8")
    for must in ('"data/private"', '"data/research/benoist"', '"research"', '"private-archive"'):
        assert must in src, must


def test_manifest_lists_private_files_with_reasons():
    m = json.loads((BASE / "PRIVATE_MANIFEST.json").read_text(encoding="utf-8"))
    assert len(m["private_files"]) >= 5
    for e in m["private_files"]:
        assert len(e["sha256"]) == 64 and e["reason"]
