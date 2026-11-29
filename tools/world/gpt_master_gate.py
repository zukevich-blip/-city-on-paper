# ruff: noqa: E501
"""Gate for the GPT/Gemini «70 new Benoist sheets» (BENOIST_EXACT_REGISTRY.json, array B).

Nothing enters the fund because a package says «confirmed». A record is accepted only if the Benoist name stands in the credit or the
file title (same rule as audit_gemini_v10.person), the person is not Guillaume-Philippe, the image is not already in the fund (title key),
and the item shows a place. Everything else is HELD with a reason (never silently dropped).

in : data/research/benoist/gpt-master/BENOIST_EXACT_REGISTRY.json, data/research/benoist/gemini-v10-audit.json, book/gallery.json (optional)
out: data/research/benoist/gpt-master/accepted.json, held.json
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from tools.world.audit_gemini_v10 import person  # noqa: E402

D = ROOT / "data/research/benoist/gpt-master"
PLACE = [("Джерси", r"Jersey|Guernesey"), ("Бретань", r"Locronan|Morlaix|Landivisiau|Huelgoat|Saint-Mathieu|Berheaume|Kergadiou|Tr[ée]mazan|Pen-March|Pont-Christ|Roche-Maurice|Pencran|Daoulas|Ch[âa]teaulin|Sainte-Anne|Morgat|Landévennec|Pleyben|Carhaix|Rust[ée]phan|Brest"),
         ("Нант и Луара", r"Craon|Landal|Lucini[èe]re|Boschet|Nort|Bourg-des-Comptes|Saint-Denis|Nantes"), ("Париж", r"Paris|Luxembourg|Louvre|Sulpice|Madeleine|Champs|Ch Elys|Ecole Militaire|Carrousel|P[èe]re ?Lachaise|Monceaux|Exposition|exposition"),
         ("Бургос", r"Burgos")]


def city_of(title: str) -> str | None:
    for c, rx in PLACE:
        if re.search(rx, title, re.I):
            return c
    return None


def key(s: str) -> str:
    return re.sub(r"\W+", "", s.lower())[:120]


def main() -> int:
    reg = json.loads((D / "BENOIST_EXACT_REGISTRY.json").read_text(encoding="utf-8"))["registries"]["B_geminiCanonicalOnlyAdditions_70"]
    audit = {}
    for r in json.loads((ROOT / "data/research/benoist/gemini-v10-audit.json").read_text(encoding="utf-8"))["records"]:
        for n in re.findall(r"\d{6,}", str(r["id"]) + str(r["record_url"])):
            audit.setdefault(n, r)
    have = set()
    gp = ROOT / "book/gallery.json"
    if gp.exists():
        for w in json.loads(gp.read_text(encoding="utf-8"))["works"]:
            if w["set"] != "benoist" or not w["id"].startswith("gm-"):
                have.add(key(w["to"]))
    acc, held = [], []
    for b in reg:
        n = (re.findall(r"\d{6,}", b["id"]) or [""])[0]
        a = audit.get(n)
        title = re.sub(r"\s+", " ", b["title"]).strip()
        why = None
        if b["id"].startswith("parismusees-"):
            who, basis = person(b["artist"], title)
            if not who:
                why = "paris_musees_credit_needs_check" if "Benoist" not in b["artist"] else "both_or_other_named_roles_unclear"
        elif a:
            who, basis = a["artist"], a["artist_basis"]
            if basis != "named_in_credit_or_title":
                why = basis
        else:
            who, basis = person(b["artist"], title)
            why = "not_in_v10_audit_and_" + basis if not who else None
        if not why and re.search(r"Games at Vauxhall|Rameau|Robert le diable", title, re.I):
            why = "not_a_benoist_lithograph_or_other_person"
        if not why and "Goupil-P" in title:
            why = "no_place_or_benoist_in_title"
        if not why and key(title) in have:
            why = "duplicate_of_existing_fund_title"
        c = city_of(title + " " + b.get("sourceUrl", "")) if not why else None
        if not why and not c:
            why = "no_place_recognised"
        rec = {"id": "gm-" + b["id"].split("-", 1)[1] if b["id"].startswith("wm-v3-") else "gm-" + b["id"], "src_id": b["id"], "title": title, "artist_credit": b["artist"], "who": who, "basis": basis,
               "city": c, "year": b["year"], "holder": b["institution"], "record_url": b["sourceUrl"], "image_url": b["imageUrl"], "rights": b["rights"]}
        if why:
            rec["held_because"] = why
            held.append(rec)
        else:
            have.add(key(title))
            acc.append(rec)
    (D / "accepted.json").write_text(json.dumps({"count": len(acc), "records": acc}, ensure_ascii=False, indent=1), encoding="utf-8")
    (D / "held.json").write_text(json.dumps({"count": len(held), "records": held}, ensure_ascii=False, indent=1), encoding="utf-8")
    from collections import Counter
    print("accepted", len(acc), "held", len(held), Counter(h["held_because"] for h in held))
    return 0


if __name__ == "__main__":
    sys.exit(main())
