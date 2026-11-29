# ruff: noqa: E501
"""Museum-standard attribution for the fund: who is named, in which role (or «роль не указана»), on whose authority, and who made the digital copy.
Statuses: museum (the holder's own record), commons (names stand in a Commons file title/credit, not checked against the print), unnamed (no person).
A person with the surname Benoist is Philippe, Félix, «both named» or «not specified»; Guillaume-Philippe Benoist is another person and is never counted.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PHIL = re.compile(r"philippe\s+benoist|p\[hilippe\]\s+benoist|benoist,\s*(?:philippe|ph\.)|ph\.\s*benoist|филипп\w*\s+бенуа", re.I)
FEL = re.compile(r"f\[[ée]lix\]\s+benoist|f[ée]lix\s+benoist|benoist,\s*f[ée]lix|\bf\.\s*benoist|феликс\w*\s+бенуа", re.I)
GUIL = re.compile(r"guillaume[\s-]+philippe", re.I)
AFTER = re.compile(r"\bafter\b|d'apr[èe]s|по рисунку", re.I)


def benoist_person(text: str) -> str:
    if GUIL.search(text):
        return "guillaume"
    p, f = bool(PHIL.search(text)), bool(FEL.search(text))
    return "both" if p and f else "philippe" if p else "felix" if f else "unspecified" if re.search(r"benoist|бенуа", text, re.I) else "none"


DE_ROLE = [(r"^gezeichnet von\s+", "рисовальщик"), (r"^lithografie von\s+", "литограф"), (r"^druck von\s+", "печатник"), (r"^verlag:?\s*", "издатель"), (r"^dessin[ée] (?:par|d'apr[èe]s)\s+", "рисовальщик"), (r"^lithographi[ée] par\s+", "литограф")]


def pieces(a: str) -> list[list]:
    out = []
    for part in re.split(r"\s*(?:;|·)\s*", re.sub(r"\.\s+(?=Verlag)", "; ", a)):
        part = part.strip()
        if not part:
            continue
        role = None
        for rx, r in DE_ROLE:
            if re.match(rx, part, re.I):
                part, role = re.sub(rx, "", part, flags=re.I), r
                break
        m = re.match(r"(.+?)\s*\(([^)]+)\)\s*$", part)
        if part.lower().startswith("изд."):
            out.append([part[4:].strip(" ."), "издатель"])
        elif m and not re.fullmatch(r"[\d\s\-–?c.ca]+", m[2]):
            out.append([m[1].strip(), role or m[2].strip()])
        else:
            out.append([(m[1] if m else part).strip() + (f" ({m[2]})" if m else ""), role])
    return out


def annotate(works: list[dict]) -> None:
    acc = {}
    f = ROOT / "data/research/benoist/gpt-master/accepted.json"
    if f.exists():
        acc = {r["id"]: r for r in json.loads(f.read_text(encoding="utf-8"))["records"]}
    for w in works:
        if w["set"] != "benoist" and not w["id"].startswith("ms-"):
            continue
        credit = acc[w["id"]]["artist_credit"] if w["id"] in acc else w["a"]
        commons = w["m"].startswith("Wikimedia") or w["id"].startswith("gm-") and "Commons" in w["m"]
        who = benoist_person(" ".join([w["a"], credit, w["to"]])) if w["set"] == "benoist" else "none"
        roles = pieces(credit if commons else w["a"])
        draw = {n for n, r in roles if r == "рисовальщик"}
        litho = {n for n, r in roles if r in ("литограф", "гравёр")}
        w["at"] = {"st": "commons" if commons else "museum", "roles": roles, "dig": w["m"],
                   "after": bool(AFTER.search(w["to"] + " " + credit)) or bool(draw and litho and not draw & litho), "bn": who}
