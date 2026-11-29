# ruff: noqa: E501
"""Turn verified ADMIT records (data/collection/candidate-verification.json) into fund records for tools.world.build_gallery.

out: data/research/benoist/v11-admitted/accepted.json  (same shape as gpt-master/accepted.json, ids `cv-<pageid>`)

Only records whose verdict is ADMIT are written: open licence stated in the Commons file metadata, Benoist named in that
metadata, image reachable, no duplicate in the fund. Anything carrying a role-review flag stays admitted as the Commons
statement of authorship and is shown with the role caveat (attribution annotate() marks photographer-credited files as after/uncertain).
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "data/collection/candidate-verification.json"
OUT = ROOT / "data/research/benoist/v11-admitted/accepted.json"


def title_of(file: str) -> str:
    t = re.sub(r"\.(jpe?g|png|tiff?)$", "", file.replace("File:", ""), flags=re.I)
    return re.sub(r"\s+", " ", t.replace("_", " ")).strip()


def main() -> int:
    v = json.loads(SRC.read_text(encoding="utf-8"))
    recs = []
    for x in v["records"]:
        if x["verdict"] != "ADMIT":
            continue
        who = "Félix Benoist" if x["person_claimed"] == "felix" else "Philippe Benoist"
        credit = re.sub(r"\s+", " ", x.get("credit") or "")[:90]
        artist = re.sub(r"\s+", " ", x.get("author_field") or "")
        recs.append({
            "id": f"cv-{x['pageid']}", "src_id": x["file"].replace("File:", ""), "title": title_of(x["file"]),
            "artist_credit": artist[:120] or who, "who": who,
            "basis": "named_in_commons_file_metadata", "city": None, "year": None,
            "holder": "Wikimedia Commons" + (f" · {credit}" if credit else ""),
            "record_url": x["file_url"], "image_url": x["thumb_url"],
            "rights": f"{x['licence']} (Commons, проверено по метаданным файла)", "licence": x["licence"],
            "flags": x.get("flags", []), "verified_on": v["checked_on"], "sha1": x["sha1"],
        })
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"version": 1, "source": "data/collection/candidate-verification.json", "records": recs}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"admitted records: {len(recs)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
