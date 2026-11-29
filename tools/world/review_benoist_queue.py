"""Reconcile Benoist review queues and optionally extract lower-margin OCR hints offline."""
from __future__ import annotations

import argparse
import json
import re
import subprocess
from collections import defaultdict
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import parse_qsl, unquote, urlencode, urlsplit

from PIL import Image, ImageOps

from tools.world.audit_gemini_v10 import person
from tools.world.gallery_evidence import local_file, write_json

ROOT = Path(__file__).resolve().parents[2]
RESEARCH = ROOT / "data/research/benoist"


def read(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def source_id(ident: str) -> str:
    ident = re.sub(r"^(?:bs|oa|gm)-", "", ident)
    if re.fullmatch(r"(?:v3|wm-v3|commons|gc-benoist)-\d+", ident):
        return "commons:" + ident.rsplit("-", 1)[1]
    if re.fullmatch(r"(?:va|vam-v3)-O\d+", ident):
        return "vam:" + ident.rsplit("-", 1)[1]
    return ident


def source_url(value: str | None) -> str | None:
    parsed = urlsplit(value or "")
    if parsed.scheme != "https" or not parsed.hostname:
        return None
    path = unquote(parsed.path).rstrip("/")
    if parsed.hostname == "commons.wikimedia.org" and path.startswith("/wiki/File:"):
        path = path.replace("_", " ")
    query = urlencode(sorted((k, v) for k, v in parse_qsl(parsed.query) if not k.startswith("utm_")))
    return parsed.hostname.removeprefix("www.") + path + ("?" + query if query else "")


def evidence_keys(ident: str, url: str | None) -> set[str]:
    keys = {"id:" + source_id(ident)}
    if source := source_url(url):
        keys.add("url:" + source)
    return keys


def lower_margin_ocr(path: Path, languages: str) -> str:
    with TemporaryDirectory() as directory, Image.open(path) as image:
        oriented = ImageOps.exif_transpose(image)
        width, height = oriented.size
        sample = oriented.crop((0, height * 3 // 4, width, height)).convert("L")
        if sample.width < 1800:
            size = (1800, round(1800 * sample.height / sample.width))
            sample = sample.resize(size, Image.Resampling.LANCZOS)
        crop = Path(directory) / "caption.png"
        ImageOps.autocontrast(sample).save(crop)
        result = subprocess.run(
            ["tesseract", str(crop), "stdout", "-l", languages, "--psm", "11"],
            check=True, timeout=30, capture_output=True, text=True,
        )
        return " ".join(result.stdout.split())


def reconcile(captions: list[dict], held: list[dict], gallery: list[dict],
              audit: list[dict], book: Path, languages: str | None = None,
              external_images: dict[str, Path] | None = None) -> dict:
    audited = {source_id(record["id"]): record for record in audit}
    by_gallery_key: dict[str, set[str]] = defaultdict(set)
    by_gallery_id = {record["id"]: record for record in gallery}
    for record in gallery:
        for key in evidence_keys(record["id"], record["u"]):
            by_gallery_key[key].add(record["id"])
    out = []
    for name, records in (("caption_queue", captions), ("held", held)):
        for record in records:
            ident = record.get("src_id") or record["id"]
            verified = audited.get(source_id(ident), {})
            url = record.get("record_url") or verified.get("record_url")
            keys = evidence_keys(ident, url)
            matches = set().union(*(by_gallery_key[k] for k in keys))
            hinted = record.get("claudeMatchedId")
            match_hint = hinted if hinted in by_gallery_id and hinted not in matches else None
            credit = record.get("artist_credit") or record.get("artist")
            who, basis = person(credit, record["title"])
            image = (external_images or {}).get(ident)
            if image is None and len(matches) == 1:
                image = local_file(book, by_gallery_id[next(iter(matches))]["i"])
            ocr = None
            status = "no_local_image" if image is None else "not_run"
            if image is not None and languages:
                try:
                    ocr = lower_margin_ocr(image, languages)
                    status = "text_extracted" if ocr else "no_text_detected"
                except (OSError, subprocess.SubprocessError):
                    status = "ocr_failed"
            margin_author, margin_basis = person(None, ocr or "")
            out.append({
                "queue": name, "id": ident, "title": record["title"], "source_url": url,
                "credit_as_listed": credit, "metadata_author_hint": who, "metadata_basis": basis,
                "ocr_status": status, "caption_ocr_raw": ocr,
                "caption_author_hint": margin_author, "caption_basis": margin_basis,
                "gallery_identity_matches": sorted(matches), "prior_match_hint": match_hint,
                "is_prior_duplicate": bool(record.get("isDuplicate")),
                "included_in_39": name == "caption_queue" and not record.get("inClaude")
                and not record.get("isDuplicate"),
                "prior_hold": record.get("held_because"), "decision": "manual_review_required",
                "image_source": "review_copy" if (external_images or {}).get(ident) else (
                    "gallery_identity_match" if image else None),
                "_keys": keys,
            })
    first = [r for r in out if r["queue"] == "caption_queue"]
    second = [r for r in out if r["queue"] == "held"]
    overlaps = [{"caption": a["id"], "held": b["id"], "keys": sorted(a["_keys"] & b["_keys"])}
                for a in first for b in second if a["_keys"] & b["_keys"]]
    for row in out:
        del row["_keys"]
    return {
        "caption_queue_rows": len(first), "caption_queue_unique_external": sum(r["included_in_39"] for r in first),
        "held_rows": len(second), "overlaps": overlaps, "languages": languages, "records": out,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--languages", help="Tesseract language spec, e.g. fra+eng")
    parser.add_argument("--images", type=Path, help="Optional review folder of exact <source-id>.<extension> files")
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    master = RESEARCH / "gpt-master"
    captions = read(master / "BENOIST_EXACT_REGISTRY.json")["registries"]["F_geminiNeedsCaptionReview_43"]
    held = read(master / "held.json")["records"]
    ids = {record.get("src_id") or record["id"] for record in captions + held}
    images = {p.stem: p for p in sorted(args.images.iterdir())
              if p.is_file() and p.stem in ids and p.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"}
              } if args.images is not None else None
    book = ROOT / "book"
    report = reconcile(captions, held, read(book / "gallery.json")["works"],
                       read(RESEARCH / "gemini-v10-audit.json")["records"], book, args.languages, images)
    write_json(args.out, report)
    print(f"{report['caption_queue_unique_external']} of {report['caption_queue_rows']} caption candidates, "
          f"{report['held_rows']} held, {len(report['overlaps'])} cross-queue identity matches, "
          f"{sum(row['caption_ocr_raw'] is not None for row in report['records'])} OCR attempts with result")


if __name__ == "__main__":
    main()
