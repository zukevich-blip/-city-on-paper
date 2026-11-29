# ruff: noqa: E501
"""Chrono-palette: the real colours of the fund by era, measured from the museum's own thumbnails (no invented swatches).

in : book/gallery.json, book/img/gallery/t/*.jpg   out: book/palette.json
"""
from __future__ import annotations

import json
import re
from pathlib import Path

from PIL import Image

BOOK = Path(__file__).resolve().parents[2] / "book"
ERAS = [("до 1800", 0, 1799), ("1800–1849", 1800, 1849), ("1850–1879", 1850, 1879), ("1880–1914", 1880, 1914), ("после 1914", 1915, 3000)]


def year(d) -> int | None:
    m = re.search(r"\b(1[5-9]\d\d)\b", str(d or ""))
    return int(m[1]) if m else None


def main() -> int:
    works = json.loads((BOOK / "gallery.json").read_text(encoding="utf-8"))["works"]
    out = []
    for label, a, b in ERAS:
        # the 1850s share the era with 1880: keep eras disjoint, photochroms (k == photo) fall into their own year
        pool = [w for w in works if (y := year(w.get("d"))) and a <= y <= b]
        sel = pool[:: max(1, len(pool) // 70)][:70]  # even stride through the era, not its first 70
        if len(sel) < 8:
            continue
        sheet = Image.new("RGB", (60 * len(sel), 60))
        for i, w in enumerate(sel):
            with Image.open(BOOK / w["th"]) as im:
                sheet.paste(im.convert("RGB").resize((60, 60)), (60 * i, 0))
        q = sheet.quantize(colors=6, method=Image.Quantize.MEDIANCUT)
        pal = q.getpalette()[:18]
        cnt = sorted(q.getcolors(), reverse=True)
        cols = [(c, pal[3 * i: 3 * i + 3]) for c, i in cnt]
        cols.sort(key=lambda t: sum(t[1]) )
        out.append({"label": label, "n": len(sel), "swatches": [f"#{c[0]:02x}{c[1]:02x}{c[2]:02x}" for _, c in cols],
                    "sample": [w["id"] for w in sel[:3]]})
    (BOOK / "palette.json").write_text(json.dumps({"note": "measured from thumbnails of the fund's own works by their stated date; works without a year are not counted", "eras": out}, ensure_ascii=False, indent=1), encoding="utf-8")
    print([(e["label"], e["n"], e["swatches"][:3]) for e in out])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
