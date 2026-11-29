# ruff: noqa: E501
"""Controlled import of the Gemini collector research (enrichments, candidates, albums, dossiers). Nothing is trusted: every record is checked, then
ACCEPTED as a CLAIM (enrichment of an existing fund work / clean candidate), or QUARANTINED with the reasons. The fund (book/gallery.json) is never edited here.

Reading: a directory, a .json/.jsonl file or a .zip. A ZIP is read in memory only (never extracted): absolute/'..'/backslash/drive names, symlinks, encrypted
members, more than 200 members, > 20 MB per member, > 60 MB in total or a compression ratio above 100 are refused.
Checks per record: URL FORMAT (https + host) is kept apart from SOURCE CREDIBILITY (institutional / community / dealer / unknown; unknown and dealer claims are kept
but marked needs_review and never reach the public model until a person lists the host in data/collection/source-review.json); fund_id must match the museum COPY
(accession, record URL or holder, at least one identifier, no contradiction); size (mm, 40-1200, aspect vs our image, basis sheet/image/plate/mount: a museum MOUNT (montage/support) is not the sheet); person (Guillaume-Philippe,
bare «Benoist»); date 1830-1905; duplicates; rights: restricted licences (CC BY-NC, CC BY-ND, «all rights reserved») are never accepted automatically.
Several sources and CONFLICTING statements are all kept (claims list per slot with a conflict flag); nothing is overwritten silently.
Usage: python -m tools.world.import_collection <dir|file|zip> [--out data/collection]"""
from __future__ import annotations

import json
import re
import sys
import zipfile
from collections import Counter
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from tools.world.attribution import benoist_person  # noqa: E402

KEYS_ID = ("fund_id", "target_id", "work_id", "id")
BASIS = {"oeuvre": "work", "œuvre": "work", "work": "work", "trait carré": "image", "trait carre": "image", "mount": "mount", "montage": "mount", "support": "mount", "mounted": "mount", "sheet": "sheet", "feuille": "sheet", "blatt": "sheet", "image": "image", "à vue": "image", "subject": "image", "plate": "plate", "cuvette": "plate", "plattenrand": "plate", "platemark": "plate"}
OPEN = re.compile(r"cc0|public domain|domaine public|no known|pdm|cc[ -]by(?![ -](nc|nd))|open access|etalab|licence ouverte", re.I)
RESTRICTED = re.compile(r"\bnc\b|non[- ]?commercial|\bnd\b|no[- ]?deriv|all rights reserved|tous droits|©", re.I)
INSTITUTIONAL = ("parismuseescollections.paris.fr", "rijksmuseum.nl", "loc.gov", "gallica.bnf.fr", "bnf.fr", "artic.edu", "metmuseum.org", "nga.gov", "clevelandart.org", "vam.ac.uk",
                 "digi.ub.uni-heidelberg.de", "parismusees.paris.fr", "europeana.eu", "archive.org", "yale.edu", "britishmuseum.org", "carnavalet.paris.fr", "museums.fivecolleges.edu", "collections.si.edu", "bl.uk", "rmn.fr", "culture.gouv.fr", "bildindex.de")
COMMUNITY = ("commons.wikimedia.org", "wikimedia.org", "wikidata.org", "wikipedia.org")
DEALER = ("ebay.", "christies.com", "sothebys.com", "invaluable.com", "liveauctioneers.com", "artnet.com", "1stdibs.com", "etsy.com", "drouot.com", "bonhams.com", "catawiki.com", "abebooks.", "rubylane.com")
LIMITS = {"members": 200, "member_bytes": 20_000_000, "total_bytes": 60_000_000, "ratio": 100}


def norm(s: str) -> str:
    s = re.sub(r"[^\w\s]", " ", (s or "").lower())
    return re.sub(r"\s+", " ", s).strip()


def host_of(url: str) -> str:
    return (urlparse(url).hostname or "").lower()


def url_format_ok(url: str) -> bool:
    u = urlparse(url)
    return u.scheme == "https" and bool(u.hostname) and "." in u.hostname and not u.username and len(url) < 1000


def credibility(url: str, reviewed: set[str]) -> str:
    h = host_of(url)
    if any(h == d or h.endswith("." + d) or h.endswith(d) for d in DEALER):
        return "dealer"
    if h in reviewed or any(h.endswith(r) for r in reviewed):
        return "institutional_by_review"
    if any(h == d or h.endswith("." + d) for d in INSTITUTIONAL):
        return "institutional"
    if any(h == d or h.endswith("." + d) for d in COMMUNITY):
        return "community"
    return "unknown"


def read_zip(path: Path) -> list[tuple[str, bytes]]:
    out, total = [], 0
    with zipfile.ZipFile(path) as zf:
        infos = zf.infolist()
        if len(infos) > LIMITS["members"]:
            raise ValueError("zip_too_many_members")
        for i in infos:
            n = i.filename
            if i.is_dir():
                continue
            if n.startswith(("/", "\\")) or "\\" in n or re.match(r"^[A-Za-z]:", n) or ".." in Path(n).parts or "\x00" in n:
                raise ValueError(f"zip_unsafe_member_name:{n[:60]}")
            if (i.external_attr >> 16) & 0o170000 == 0o120000:
                raise ValueError(f"zip_symlink_member:{n[:60]}")
            if i.flag_bits & 0x1:
                raise ValueError("zip_encrypted_member")
            if i.file_size > LIMITS["member_bytes"] or (i.compress_size and i.file_size / i.compress_size > LIMITS["ratio"]):
                raise ValueError(f"zip_member_too_large_or_bomb:{n[:60]}")
            total += i.file_size
            if total > LIMITS["total_bytes"]:
                raise ValueError("zip_total_too_large")
            if n.lower().endswith((".json", ".jsonl")):
                with zf.open(i) as fh:
                    data = fh.read(LIMITS["member_bytes"] + 1)  # never trust the declared size alone
                if len(data) > LIMITS["member_bytes"]:
                    raise ValueError(f"zip_member_too_large_or_bomb:{n[:60]}")
                out.append((Path(n).name, data))
    return out


def load_sources(src: Path) -> list[tuple[str, bytes]]:
    if src.is_dir():
        return [(f.name, f.read_bytes()) for f in sorted(src.glob("**/*")) if f.suffix.lower() in (".json", ".jsonl") and f.is_file()]
    if src.suffix.lower() == ".zip":
        return read_zip(src)
    return [(src.name, src.read_bytes())]


def parse_items(name: str, data: bytes) -> list[dict]:
    txt = data.decode("utf-8")
    if name.lower().endswith(".jsonl"):
        return [json.loads(line) for line in txt.splitlines() if line.strip()]
    d = json.loads(txt)
    items = d if isinstance(d, list) else next((v for k, v in d.items() if isinstance(v, list) and k in ("records", "items", "enrichments", "works")), [])
    return [r for r in items if isinstance(r, dict)]


def parse_dims(rec: dict) -> tuple[float | None, float | None, str | None]:
    h, w = rec.get("height_mm"), rec.get("width_mm")
    if h is None and w is None:
        txt = str(rec.get("dimensions") or rec.get("size") or "")
        m = re.search(r"(\d+[.,]?\d*)\s*[x×х]\s*(\d+[.,]?\d*)\s*(mm|cm|in|inch|мм|см)?", txt, re.I)
        if not m:
            return None, None, None if not txt else "dimensions_unparsed"
        a, b = (float(m[1].replace(",", ".")), float(m[2].replace(",", ".")))
        u = (m[3] or "mm").lower()
        k = 10 if u in ("cm", "см") else 25.4 if u in ("in", "inch") else 1
        h, w = a * k, b * k
    try:
        h, w = float(h), float(w)
    except (TypeError, ValueError):
        return None, None, "dimensions_not_numbers"
    if not (40 <= h <= 1200 and 40 <= w <= 1200):
        return None, None, "dimensions_implausible"
    return round(h, 1), round(w, 1), None


def year_of(s) -> int | None:
    m = re.search(r"\b(1[5-9]\d\d|20\d\d)\b", str(s or ""))
    return int(m[1]) if m else None


GENERIC = {"musee", "museum", "museums", "collection", "collections", "library", "bibliotheque", "histoire", "open", "archive", "de", "la", "of", "the", "and", "via", "print", "prints"}


def holder_tokens(s: str) -> set[str]:
    return {t for t in norm(s).split() if len(t) > 2 and t not in GENERIC}


def url_key(u: str) -> str:
    """The same record page is often written with or without www. and a language segment."""
    u = re.sub(r"^https?://(www\.)?", "", (u or "").strip().rstrip("/").lower())
    return re.sub(r"/(fr|de|en|nl|it|es)/", "/", u, count=1)


def acc_key(a: str) -> str:
    return norm(a).replace("node ", "").replace("parismusees ", "").strip()


def copy_matches(target: dict, r: dict) -> list[str]:
    """Reasons the record does not describe THIS museum copy ([] = confirmed by at least one identifier and contradicted by none).
    A matching ACCESSION makes a differently written record URL (slug vs node page) only a note; a matching URL does not excuse a contradicting accession."""
    why, hit, acc_ok = [], 0, False
    acc = acc_key(str(r.get("accession") or ""))
    if acc:
        hit += 1
        acc_ok = acc == acc_key(target["n"])
        if not acc_ok:
            why.append("fund_id_copy_mismatch:accession")
    ru = str(r.get("record_url") or r.get("object_url") or "")
    if ru:
        hit += 1
        if url_key(ru) != url_key(target["u"]) and not acc_ok:
            why.append("fund_id_copy_mismatch:record_url")
    hold = norm(str(r.get("holder") or ""))
    if hold:
        hit += 1
        if not holder_tokens(hold) & holder_tokens(norm(target["m"])):  # the same institution named differently is fine; a different one is not
            why.append("fund_id_copy_mismatch:holder")
    if not hit:
        why.append("fund_id_copy_not_confirmed_no_accession_record_url_or_holder")
    return why


def run(src: Path, out: Path) -> dict:
    fund = {w["id"]: w for w in json.loads((ROOT / "book/gallery.json").read_text(encoding="utf-8"))["works"]}
    by_url = {w["u"].rstrip("/"): w["id"] for w in fund.values()}
    by_acc = {norm(w["n"]) + "|" + norm(w["m"]): w["id"] for w in fund.values()}
    by_title = {norm(w["to"]) + "|" + norm(w["m"]): w["id"] for w in fund.values()}
    rv = ROOT / "data/collection/source-review.json"
    reviewed = set(json.loads(rv.read_text(encoding="utf-8")).get("hosts", [])) if rv.exists() else set()
    recs: list[dict] = []
    for name, data in load_sources(src):
        for r in parse_items(name, data):
            recs.append({**r, "_file": name})
    acc: dict[str, dict] = {}
    quar, cands = [], []
    seen_url: dict[str, str] = {}
    for r in recs:
        why: list[str] = []
        url = str(r.get("source_url") or r.get("url") or "")
        fmt = url_format_ok(url)
        if not fmt:
            why.append("source_url_format_invalid")
        cred = credibility(url, reviewed) if fmt else "none"
        if not (r.get("source_name") or r.get("holder") or r.get("source")):
            why.append("no_named_source")
        tid = next((r[k] for k in KEYS_ID if r.get(k)), None)
        target = fund.get(tid) if tid else None
        kind = "enrichment" if target else "candidate"
        if tid and not target:
            why.append("fund_id_not_found")
        if target:
            why += copy_matches(target, r)
        rights = str(r.get("rights") or r.get("licence") or "")
        if rights and RESTRICTED.search(rights):
            why.append("restricted_licence_nc_nd_or_reserved_needs_owner_decision")
        creds = " ".join(str(r.get(k) or "") for k in ("artist", "credit", "creators", "author"))
        person = benoist_person(creds + " " + str(r.get("title") or ""))
        if person == "guillaume":
            why.append("other_person_guillaume_philippe_benoist")
        elif person == "unspecified" and kind == "candidate":
            why.append("benoist_surname_without_first_name")
        h, w, dwhy = parse_dims(r)
        if dwhy:
            why.append(dwhy)
        basis = BASIS.get(str(r.get("dimension_basis") or r.get("measured") or "").lower().strip())
        if (h or w) and not basis:
            why.append("dimension_basis_missing_sheet_image_or_plate")
        if h and w and target and target["w"] and target["h"]:
            ratio = (h / w) / (target["h"] / target["w"])
            if not 0.75 <= ratio <= 1.33 and basis not in ("sheet", "mount"):
                why.append(f"aspect_mismatch_with_our_image_{ratio:.2f}")
        y = year_of(r.get("date") or r.get("date_text"))
        if (r.get("date") or r.get("date_text")) and (y is None or not 1830 <= y <= 1905):
            why.append("date_outside_1830_1905_or_unparsed")
        title_key = norm(str(r.get("title") or "")) + "|" + norm(str(r.get("holder") or r.get("source_name") or ""))
        if kind == "candidate":
            u = url.rstrip("/")
            dup = by_url.get(u) or by_acc.get(norm(str(r.get("accession") or "")) + "|" + norm(str(r.get("holder") or ""))) or by_title.get(title_key)
            if dup:
                why.append(f"duplicate_of_fund:{dup}")
            if u in seen_url:
                why.append(f"duplicate_in_archive:{seen_url[u]}")
            seen_url.setdefault(u, str(r.get("title") or "")[:40])
            if not OPEN.search(rights):
                why.append("no_open_licence_marker")
        rec = {k: v for k, v in r.items() if not k.startswith("_")}
        rec["_file"] = r["_file"]
        if why:
            quar.append({"record": rec, "kind": kind, "reasons": why})
            continue
        if kind == "candidate":
            cands.append({"record": rec, "person": person, "year": y, "url_format_ok": fmt, "source_credibility": cred, "needs_review": cred in ("unknown", "dealer")})
            continue
        e = acc.setdefault(tid, {})
        claim = {"source_url": url, "source_name": str(r.get("source_name") or r.get("holder") or r.get("source")), "source_credibility": "unverified_field" if r.get("unverified_field") else cred, "needs_review": cred in ("unknown", "dealer") or bool(r.get("unverified_field")), "confidence": r.get("confidence"), "file": r["_file"]}
        if h and w:
            e.setdefault("physical", {}).setdefault(basis, []).append({"height_mm": h, "width_mm": w, **claim})
        if r.get("state") or r.get("impression_state"):
            e.setdefault("state", []).append({"label": str(r.get("state") or r.get("impression_state")), **claim})
        if r.get("publisher") or r.get("printer") or r.get("edition"):
            e.setdefault("edition", []).append({"publisher": r.get("publisher"), "printer": r.get("printer"), "issue": r.get("edition"), **claim})
        for slot, val in (("series", r.get("series")), ("plate_no", r.get("plate_no")), ("date", r.get("date")), ("inscription", r.get("inscription"))):
            if val not in (None, ""):
                e.setdefault("work", {}).setdefault(slot, []).append({"value": val, **claim})
        if r.get("catalogue_refs") or r.get("refs"):
            e.setdefault("refs", []).extend({"ref": x, **claim} for x in (r.get("catalogue_refs") or r.get("refs")))
    conflicts = 0
    for e in acc.values():  # keep every claim; only FLAG disagreement
        cs = []
        for basis, ms in (e.get("physical") or {}).items():
            if any(abs(a["height_mm"] - b["height_mm"]) > 3 or abs(a["width_mm"] - b["width_mm"]) > 3 for a in ms for b in ms):
                cs.append(f"physical:{basis}")
        if len({norm(c["label"]) for c in e.get("state", [])}) > 1:
            cs.append("state")
        if len({(norm(str(c.get("publisher") or "")), norm(str(c.get("printer") or "")), norm(str(c.get("issue") or ""))) for c in e.get("edition", [])}) > 1:
            cs.append("edition")
        for slot, items in (e.get("work") or {}).items():
            if len({norm(str(c["value"])) if slot != "date" else str(year_of(c["value"])) for c in items}) > 1:
                cs.append(f"work:{slot}")
        e["conflicts"] = cs
        conflicts += bool(cs)
    out.mkdir(parents=True, exist_ok=True)
    (out / "enrichment.json").write_text(json.dumps(acc, ensure_ascii=False, indent=1), encoding="utf-8")
    (out / "quarantine.json").write_text(json.dumps(quar, ensure_ascii=False, indent=1), encoding="utf-8")
    (out / "candidates.json").write_text(json.dumps(cands, ensure_ascii=False, indent=1), encoding="utf-8")
    rep = {"records": len(recs), "enriched_works": len(acc), "works_with_conflicting_claims": conflicts, "candidates_clean": len(cands), "quarantined": len(quar),
           "claims_needing_source_review": sum(1 for e in acc.values() for c in [*(c for ms in (e.get("physical") or {}).values() for c in ms), *e.get("state", []), *e.get("edition", []), *(c for v in (e.get("work") or {}).values() for c in v)] if c.get("needs_review")),
           "reasons": Counter(x.split(":")[0] for q in quar for x in q["reasons"]).most_common()}
    (out / "import-report.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding="utf-8")
    return rep


if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    o = Path(sys.argv[sys.argv.index("--out") + 1]) if "--out" in sys.argv else ROOT / "data/collection"
    if not a:
        raise SystemExit(__doc__)
    print(json.dumps(run(Path(a[0]), o), ensure_ascii=False, indent=1))
