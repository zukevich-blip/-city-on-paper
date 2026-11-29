"""Build the static gallery browse index from the canonical, rights-reviewed gallery JSON."""
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

BOOK = Path(__file__).resolve().parents[2] / "book"
PAGE_SIZE = 72
FIELDS = ("id", "t", "to", "a", "d", "c", "k", "kr", "set", "m", "th", "w", "h")


def era(work):
    match = re.search(r"\b(1[5-9]\d\d)\b", str(work.get("d") or ""))
    y = int(match[1]) if match else 0
    return "" if not y else "XVII и раньше" if y < 1700 else "XVIII век" if y < 1800 else (
        "1800–1849" if y < 1850 else "1850 и позже"
    )


def build(source: Path, output: Path) -> None:
    def encode(payload):
        return json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode()

    works = json.loads(source.read_bytes())["works"]
    rows = [{key: w[key] for key in FIELDS if key in w} | {"e": era(w)} for w in works]
    pages = [rows[i:i + PAGE_SIZE] for i in range(0, len(rows), PAGE_SIZE)]
    fields = ("c", "set", "k", "a", "e")
    facets = {key: Counter(r[key] for r in rows if r.get(key)).most_common() for key in fields}
    filters = [{key: dict(Counter(r[key] for r in page if r.get(key))) for key in fields} for page in pages]
    facets["a"] = facets["a"][:24]
    payloads = [encode(page) for page in pages]
    version = hashlib.sha256(b"\n".join([encode(facets), *payloads])).hexdigest()[:16]
    output.mkdir(parents=True, exist_ok=True)
    for i, page in enumerate(pages[1:], 1):
        (output / f"{i}.json").write_bytes(encode({"version": version, "rows": page}))
    index = {
        "version": version, "count": len(rows), "facets": facets,
        "pages": [len(page) for page in pages], "first": pages[0] if pages else [],
    }
    (output / "index.json").write_bytes(encode(index))
    (output / "filters.json").write_bytes(encode({"version": version, "rows": filters}))
    for path in output.glob("*.json"):
        if path.stem.isdecimal() and (int(path.stem) == 0 or int(path.stem) >= len(pages)):
            path.unlink()


if __name__ == "__main__":
    build(BOOK / "gallery.json", BOOK / "gallery-data")
