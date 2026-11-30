# ruff: noqa: E501
"""Download the thumbnails of admitted Commons candidates that the repository does not hold yet (v1.2).

Meant to run from CI (the runner's address is not rate-limited by Wikimedia the way the development sandbox is):
  python -m tools.world.fetch_admitted_images <out_dir>
One request per 3 s, polite User-Agent, 3 tries; files are named <id>.jpg like book/img/gallery. Nothing is written into the repository.
"""
from __future__ import annotations

import json
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
UA = "CityOnPaperResearch/1.2 (museum research; github.com/zukevich-blip/-city-on-paper)"


def main(out: Path) -> int:
    out.mkdir(parents=True, exist_ok=True)
    recs = json.loads((ROOT / "data/research/benoist/v11-admitted/accepted.json").read_text(encoding="utf-8"))["records"]
    miss = 0
    for r in recs:
        dest = ROOT / "book/img/gallery" / f"{r['id']}.jpg"
        if dest.exists():
            continue
        for k in range(3):
            try:
                with urllib.request.urlopen(urllib.request.Request(r["image_url"], headers={"User-Agent": UA}), timeout=60) as resp:
                    (out / f"{r['id']}.jpg").write_bytes(resp.read())
                print("ok", r["id"], flush=True)
                break
            except Exception as e:
                print("retry", r["id"], k, e, flush=True)
                time.sleep(10 * (k + 1))
        else:
            miss += 1
        time.sleep(3)
    print("missing:", miss)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(Path(sys.argv[1])))
