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


ROLE_LABELS = {"print made by": "литограф", "lithographed by": "литограф", "after": "автор оригинала", "drawn by": "рисовальщик",
               "published by": "издатель", "printed by": "печатник", "engraved by": "гравёр"}
ROLE_RX = re.compile(r"\b(print made by|lithographed by|drawn by|published by|printed by|engraved by|after)\s*:\s*", re.I)


def artist_pieces(artist: str) -> str:
    """Commons Artist field -> the `a;b (role)` form tools.world.attribution.pieces() understands. Roles are only taken from labels the file itself carries."""
    a = re.sub(r"\s+", " ", artist).strip()
    parts = ROLE_RX.split(a)
    if len(parts) > 2:  # ['', 'Print made by', 'Name ', 'After', 'Name ...']
        out = []
        for lab, name in zip(parts[1::2], parts[2::2], strict=False):
            name = name.strip(" ;,")
            if name:
                out.append(f"{name} ({ROLE_LABELS[lab.lower()]})")
        return "; ".join(out)
    if " / " in a:
        return "; ".join(x.strip() for x in a.split(" / ") if x.strip())
    segs = [x.strip() for x in a.split(",")]
    if len(segs) >= 2 and not re.search(r"\d", a) and all(len(x.split()) >= 2 for x in segs):
        return "; ".join(segs)
    return a


def rights_of(x: dict) -> str:
    """LoC items are 'no known restrictions', not a licence of the museum: say so; the Commons tag is quoted beside it."""
    if "LCCN" in x["file"] or "Library of Congress" in (x.get("credit") or ""):
        return f"Нет известных ограничений на воспроизведение (Library of Congress); на Commons: {x['licence']}"
    return f"{x['licence']} (Commons, проверено по метаданным файла)"


# the Commons Artist field is cut or garbled for these files; the credit is restated from the file title and marked as such
CREDIT_OVERRIDE = {56624294: "Philippe Benoist; Adolphe Bayot (по названию файла Commons)"}


def main() -> int:
    v = json.loads(SRC.read_text(encoding="utf-8"))
    recs = []
    for x in v["records"]:
        if x["verdict"] != "ADMIT":
            continue
        if re.search(r"\bBenois\b(?!\s+t)", x["file"]):  # 'Benois tBayot' is a typo for 'Benoist' (Artist field agrees); a bare 'Benois' is the Benois family spelling
            continue  # file name spells 'Benois' (Benois family/Russian architect possible): identity too weak to admit without a human check
        who = "Félix Benoist" if x["person_claimed"] == "felix" else "Philippe Benoist"
        credit = re.sub(r"\s+", " ", x.get("credit") or "")[:90]
        artist = re.sub(r"\s+", " ", x.get("author_field") or "")
        recs.append({
            "id": f"cv-{x['pageid']}", "src_id": x["file"].replace("File:", ""), "title": title_of(x["file"]),
            "artist_credit": CREDIT_OVERRIDE.get(x["pageid"]) or artist_pieces(artist)[:200] or who, "who": who,
            "basis": "named_in_commons_file_metadata", "city": None, "year": None,
            "holder": "Wikimedia Commons" + (f" · {credit}" if credit else ""),
            "record_url": x["file_url"], "image_url": x["thumb_url"],
            "rights": rights_of(x), "licence": x["licence"],
            "flags": x.get("flags", []), "verified_on": v["checked_on"], "sha1": x["sha1"],
        })
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"version": 1, "source": "data/collection/candidate-verification.json", "records": recs}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"admitted records: {len(recs)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
