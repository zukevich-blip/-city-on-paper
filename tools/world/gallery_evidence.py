"""Build offline visual neighbours and a source-evidence ledger from the checked-in gallery."""
from __future__ import annotations

import argparse
import hashlib
import heapq
import json
from collections import defaultdict
from pathlib import Path
from urllib.parse import urlsplit

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
BUCKETS = 32
NEIGHBOURS = 6


def bucket(ident: str) -> int:
    """Keep this ASCII-ID fold in sync with book/visual.js."""
    return sum(map(ord, ident)) % BUCKETS


def local_file(book: Path, name: str) -> Path | None:
    path = (book / name).resolve()
    return path if path.is_relative_to(book) and path.is_file() else None


def difference_hash(path: Path) -> int:
    """64-bit horizontal dHash after EXIF orientation and an 8% edge trim."""
    with Image.open(path) as image:
        oriented = ImageOps.exif_transpose(image)
        width, height = oriented.size
        left, top = width * 8 // 100, height * 8 // 100
        px = list(oriented.crop((left, top, width - left, height - top)).convert("L")
                  .resize((9, 8), Image.Resampling.LANCZOS).get_flattened_data())
    digest = 0
    for row in range(0, 72, 9):
        for col in range(8):
            digest = (digest << 1) | (px[row + col] > px[row + col + 1])
    return digest


def source_status(url: str | None, rights: str | None) -> str:
    parsed = urlsplit(url or "")
    if parsed.scheme != "https" or not parsed.hostname or not rights:
        return "incomplete_source_evidence"
    if parsed.hostname == "commons.wikimedia.org":
        return "commons_file_statement_not_live_rechecked"
    return "gallery_source_statement_not_live_rechecked"


def build(book: Path) -> tuple[list[dict], dict]:
    gallery = json.loads((book / "gallery.json").read_text(encoding="utf-8"))["works"]
    by_id = {}
    exact = defaultdict(list)
    hashes = {}
    evidence = {}
    for work in gallery:
        ident = work["id"]
        if ident in by_id or not ident.isascii():
            raise ValueError(f"Invalid or duplicate gallery ID: {ident}")
        by_id[ident] = work
        original = local_file(book, work["i"])
        thumbnail = local_file(book, work["th"])
        sha = None
        if original:
            with original.open("rb") as stream:
                digest = hashlib.sha256()
                for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                    digest.update(chunk)
                sha = digest.hexdigest()
            exact[sha].append(ident)
        if thumbnail or original:
            hashes[ident] = difference_hash(thumbnail or original)
        evidence[ident] = {
            "source": work["u"], "holder": work["m"], "inventory": work["n"],
            "credit_as_listed": work["a"], "rights_as_listed": work["r"],
            "place_as_listed": work["c"], "status": source_status(work["u"], work["r"]),
            "local_derivative_sha256": sha, "dhash64": f"{hashes[ident]:016x}" if ident in hashes else None,
        }
    shards: list[dict] = [{} for _ in range(BUCKETS)]
    for ident, digest in hashes.items():
        ranks = heapq.nsmallest(NEIGHBOURS, (
            ((digest ^ compared).bit_count(), other)
            for other, compared in hashes.items() if other != ident
        ))
        shards[bucket(ident)][ident] = [
            [other, by_id[other]["t"], by_id[other]["th"] if local_file(book, by_id[other]["th"])
             else by_id[other]["i"], distance,
             bool(evidence[ident]["local_derivative_sha256"] and evidence[ident]["local_derivative_sha256"]
                  == evidence[other]["local_derivative_sha256"])]
            for distance, other in ranks
        ]
    return shards, {
        "method": "local gallery derivative SHA-256 and 64-bit dHash",
        "records": evidence,
        "digital_derivative_groups": sorted(sorted(ids) for ids in exact.values() if len(ids) > 1),
        "index_count": len(hashes),
    }


def write_json(path: Path, document: dict) -> None:
    path.write_text(json.dumps(document, ensure_ascii=False, separators=(",", ":"), sort_keys=True) + "\n",
                    encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--book", type=Path, default=ROOT / "book")
    parser.add_argument("--ledger", type=Path, required=True)
    options = parser.parse_args()
    book = options.book.resolve()
    shards, ledger = build(book)
    output = book / "visual-data"
    output.mkdir(exist_ok=True)
    for index, shard in enumerate(shards):
        write_json(output / f"v1-{index}.json", shard)
    write_json(options.ledger, ledger)
    print(f"{ledger['index_count']} indexed, {len(ledger['digital_derivative_groups'])} exact-byte groups")


if __name__ == "__main__":
    main()
