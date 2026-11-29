# ruff: noqa: E501
"""Re-check of the accepted Commons records of the Benoist fund against the files' own Commons metadata (licence, artist credit, date).
One batched request. out: data/research/benoist/gpt-master/recheck.json; the gate/builder use the verified licence, never the package's claim."""
from __future__ import annotations

import json
import re
import subprocess
import time
from pathlib import Path

D = Path(__file__).resolve().parents[2] / "data/research/benoist/gpt-master"


def main() -> int:
    acc = json.loads((D / "accepted.json").read_text(encoding="utf-8"))["records"]
    todo = {}
    for r in acc:
        m = re.search(r"-(\d{5,})$", r["src_id"])
        if m and "commons.wikimedia.org" in r["record_url"]:
            todo[m[1]] = r["id"]  # the numeric part of the Commons ids in the package is the page id
    out = {}
    pids = list(todo)
    for i in range(0, len(pids), 40):
        chunk = pids[i:i + 40]
        u = "https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=extmetadata&pageids=" + "|".join(chunk)
        d = None
        for k in range(4):
            r = subprocess.run(["curl", "-s", "-m", "50", "-A", "CityOnPaperMuseum/1.0 (private research)", u], capture_output=True, text=True).stdout
            try:
                d = json.loads(r)
                break
            except ValueError:
                time.sleep(8 * (k + 1))
        for pid, p in (((d or {}).get("query") or {}).get("pages") or {}).items():
            em = ((p.get("imageinfo") or [{}])[0]).get("extmetadata") or {}
            def g(k, em=em):
                return re.sub(r"<[^>]+>", "", (em.get(k) or {}).get("value", ""))

            if pid in todo:
                out[todo[pid]] = {"licence": g("LicenseShortName"), "artist": g("Artist")[:200], "upload_or_scan_date_not_work_date": g("DateTimeOriginal")[:60], "restrictions": g("Restrictions"), "title": p.get("title", "")}
        time.sleep(3)
    (D / "recheck.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    from collections import Counter
    print(len(out), "of", len(todo), Counter(v["licence"] for v in out.values()))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
