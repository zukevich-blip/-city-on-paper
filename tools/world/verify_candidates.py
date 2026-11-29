# ruff: noqa: E501
"""Verify Gemini Benoist candidates against Wikimedia Commons file metadata (v1.1).

in : data/collection/candidates.json (14 clean Commons candidates)
     data/collection/deferred-resolution.json (confirmed-deferred ids: gc-benoist-/wm-v3- <pageid>)
     book/gallery.json (existing fund) + book/benoist-sheets.json
out: data/collection/candidate-verification.json

Per record: Commons imageinfo/extmetadata (licence, author, credit, restrictions), image availability
(HEAD on a 960 px thumbnail), author-identity evidence, duplicate checks against the fund, and a verdict:
  ADMIT     open licence + identity confirmed in file metadata + image reachable + not in fund
  HOLD_*    one reason it must not enter the fund yet (licence / identity / image / duplicate / coauthor)
Nothing is added to the public fund by this script; admission is a separate, reviewed step.
Only network access: commons.wikimedia.org API + upload.wikimedia.org HEAD. No private data is sent.
"""
from __future__ import annotations

import html
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
UA = "CityOnPaperResearch/1.1 (museum research; github.com/zukevich-blip/-city-on-paper)"
API = "https://commons.wikimedia.org/w/api.php"

OPEN = re.compile(r"^(public domain|pd[-\s]|cc0|cc[-\s]?zero|no known|pdm|attribution only|cc[-\s]by(?![-\s]?(nc|nd)))", re.I)
RESTRICTED = re.compile(r"(\bnc\b|non-?commercial|\bnd\b|no[-\s]?deriv|all rights reserved|©)", re.I)
HOMONYM = re.compile(r"guillaume[-\s]philippe|antoine[-\s]benoist|madame benoist|marie[-\s]guillemine|benoist-m[ée]chin|benoît\b", re.I)


def get(url: str, tries: int = 6, head: bool = False):
    for k in range(tries):
        req = urllib.request.Request(url, headers={"User-Agent": UA}, method="HEAD" if head else "GET")
        try:
            with urllib.request.urlopen(req, timeout=25) as r:
                return r.status, (b"" if head else r.read())
        except urllib.error.HTTPError as e:
            if e.code in (429, 503) and k < tries - 1:
                time.sleep(min(20.0, float(e.headers.get("Retry-After") or 2 * (k + 1))))
                continue
            return e.code, b""
        except Exception:
            time.sleep(2 * (k + 1))
    return 0, b""


def strip(s: str | None) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", str(s) if s is not None else ""))).strip()


def load_json(p: str):
    return json.loads((ROOT / p).read_text(encoding="utf-8"))


def pageid_of(gid: str) -> int | None:
    m = re.search(r"(\d{5,})$", gid)
    return int(m.group(1)) if m else None


def fund_index():
    keys = {"urls": set(), "ids": set(), "acc": set(), "titles": set()}
    for w in load_json("book/gallery.json")["works"]:
        keys["ids"].add(w["id"])
        if w.get("u"):
            keys["urls"].add(urllib.parse.unquote(w["u"]).lower())
        if w.get("n"):
            keys["acc"].add(str(w["n"]).lower())
        keys["titles"].add(re.sub(r"\W+", "", (w.get("to") or w["t"]).lower()))
    for s in load_json("book/benoist-sheets.json")["sheets"]:
        keys["urls"].add(urllib.parse.unquote(s.get("record_url") or "").lower())
        keys["acc"].add(str(s.get("accession") or "").lower())
    return keys


def commons(pageids: list[int]) -> dict[int, dict]:
    out: dict[int, dict] = {}
    for i in range(0, len(pageids), 20):
        chunk = pageids[i:i + 20]
        q = urllib.parse.urlencode({
            "action": "query", "format": "json", "pageids": "|".join(map(str, chunk)),
            "prop": "imageinfo|categories", "iiprop": "url|size|mime|sha1|extmetadata", "iiurlwidth": 960,
            "cllimit": "max", "clshow": "!hidden"})
        st, body = get(f"{API}?{q}")
        if st != 200:
            print("API", st, chunk, file=sys.stderr, flush=True)
            continue
        for pid, p in json.loads(body)["query"]["pages"].items():
            out[int(pid)] = p
        time.sleep(1.2)
    return out


def assess(rec: dict, page: dict | None, fund: dict) -> dict:
    r = {"gemini_id": rec["gid"], "pageid": rec["pid"], "source_set": rec["set"], "person_claimed": rec["person"]}
    if not page or "imageinfo" not in page:
        return {**r, "verdict": "HOLD_NO_FILE", "reason": "Commons page/image not returned (deleted or id wrong)"}
    ii = page["imageinfo"][0]
    em = {k: strip(v.get("value")) for k, v in (ii.get("extmetadata") or {}).items()}
    title = page["title"]
    lic = em.get("LicenseShortName", "")
    terms = em.get("UsageTerms", "")
    restr = em.get("Restrictions", "")
    cats = [c["title"].replace("Category:", "") for c in page.get("categories", [])]
    blob = " ".join([title, em.get("ObjectName", ""), em.get("ImageDescription", ""), em.get("Artist", ""), em.get("Credit", ""), " ".join(cats)])
    # identity evidence
    who = []
    if re.search(r"philippe\s+benoist|benoist,\s*philippe|ph\.\s*benoist|benoist\s+del|philippe\s+benoist", blob, re.I):
        who.append("Philippe Benoist named")
    if re.search(r"f[ée]lix\s+benoist|benoist,\s*f[ée]lix|f\.\s*benoist", blob, re.I):
        who.append("Félix Benoist named")
    if re.search(r"\bbenoist\b", blob, re.I) and not who:
        who.append("surname only")
    homonym = HOMONYM.search(blob)
    low = " ".join([lic, terms, restr])
    if RESTRICTED.search(low):
        lic_class = "restricted"
    elif OPEN.search(lic) or OPEN.search(terms):
        lic_class = "open"
    else:
        lic_class = "unclear"
    # duplicates
    dup = []
    file_url = "https://commons.wikimedia.org/wiki/" + title.replace(" ", "_")
    if urllib.parse.unquote(file_url).lower() in fund["urls"]:
        dup.append("same Commons URL in fund")
    for suffix in ("oa-wm-v3-", "oa-gc-benoist-", "oa-cm-", "oa-"):
        if f"{suffix}{rec['pid']}" in fund["ids"]:
            dup.append(f"fund id {suffix}{rec['pid']}")
            break
    for ac in re.findall(r"LCCN\d+", title):
        if ac.lower() in fund["acc"]:
            dup.append(f"accession {ac} in fund")
    norm = re.sub(r"\W+", "", re.sub(r"\.(jpe?g|png|tiff?)$", "", title.replace("File:", ""), flags=re.I).lower())
    if norm in fund["titles"]:
        dup.append("title identical to fund work")
    # image availability
    thumb = ii.get("thumburl") or ii.get("url")
    st, _ = get(thumb, tries=4, head=True) if thumb else (0, b"")
    time.sleep(2.0)
    r.update({
        "file": title, "file_url": file_url, "licence": lic or None, "usage_terms": terms or None,
        "restrictions": restr or None, "licence_class": lic_class,
        "author_field": em.get("Artist") or None, "credit": em.get("Credit") or None,
        "date_field": em.get("DateTimeOriginal") or None,
        "categories": cats[:12], "identity_evidence": who, "homonym_flag": homonym.group(0) if homonym else None,
        "mime": ii.get("mime"), "width": ii.get("width"), "height": ii.get("height"), "sha1": ii.get("sha1"),
        "original_url": ii.get("url"), "thumb_url": thumb, "thumb_status": st, "duplicates": dup,
    })
    flags = []
    if re.search(r"frond|google art project|photograph|photo\b", blob, re.I):
        flags.append("role review: file also credits a photographer/digitiser; Benoist is the print's draughtsman or lithographer, not the photographer")
    if re.search(r"cc[-\s]by[-\s]sa", lic, re.I):
        flags.append("share-alike licence: credit line and licence link required on the sheet page")
    if em.get("Artist") and not re.search(r"benoist", em.get("Artist", ""), re.I):
        flags.append("Artist field does not name Benoist; identity rests on title/description")
    r["flags"] = flags
    # verdict (first failing gate wins)
    if rec["set"] == "coauthor":
        r["verdict"], r["reason"] = "HOLD_COAUTHOR", "Gemini: co-author album, not a Benoist work; stays in album library only"
    elif lic_class != "open":
        r["verdict"], r["reason"] = "HOLD_LICENCE", f"licence '{lic or terms or 'missing'}' is {lic_class}; fund admits only open (PD/CC0/CC BY/BY-SA) with source statement"
    elif homonym:
        r["verdict"], r["reason"] = "HOLD_IDENTITY", f"homonym marker '{homonym.group(0)}' in file metadata"
    elif not who or who == ["surname only"]:
        r["verdict"], r["reason"] = "HOLD_IDENTITY", "file metadata names only the surname; identity of the Benoist not confirmed"
    elif dup:
        r["verdict"], r["reason"] = "HOLD_DUPLICATE", "; ".join(dup)
    elif st == 429:
        r["verdict"], r["reason"] = "RECHECK_IMAGE", "thumbnail check rate-limited by Wikimedia (429), not a missing image; rerun with --retry-image"
    elif st != 200:
        r["verdict"], r["reason"] = "HOLD_IMAGE", f"thumbnail HEAD returned {st}"
    else:
        r["verdict"], r["reason"] = "ADMIT", "open licence, identity named in file metadata, image reachable, not in fund"
    return r


def retry_images() -> int:
    path = ROOT / "data/collection/candidate-verification.json"
    out = json.loads(path.read_text(encoding="utf-8"))
    for x in out["records"]:
        if x["verdict"] != "RECHECK_IMAGE":
            continue
        for _ in range(3):
            time.sleep(25)
            st, _b = get(x["thumb_url"], tries=2, head=True)
            if st != 429:
                break
        x["thumb_status"] = st
        if st == 200:
            x["verdict"], x["reason"] = "ADMIT", "open licence, identity named in file metadata, image reachable (rechecked), not in fund"
        elif st != 429:
            x["verdict"], x["reason"] = "HOLD_IMAGE", f"thumbnail HEAD returned {st}"
        print(x["gemini_id"], x["verdict"], flush=True)
        path.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    out["counts"] = {}
    for x in out["records"]:
        out["counts"][x["verdict"]] = out["counts"].get(x["verdict"], 0) + 1
    path.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(out["counts"])
    return 0


def main() -> int:
    if "--retry-image" in sys.argv:
        return retry_images()
    fund = fund_index()
    recs = []
    for c in load_json("data/collection/candidates.json"):
        recs.append({"gid": c["record"]["gemini_id"], "pid": pageid_of(c["record"]["gemini_id"]), "set": "clean14", "person": c["person"]})
    seen = {r["pid"] for r in recs}
    for d in load_json("data/collection/deferred-resolution.json")["deferred"]:
        v = d["gemini_verdict"]
        if not v.startswith("CONFIRMED"):
            continue
        pid = pageid_of(d["old_id"])
        if pid is None or pid in seen or not re.match(r"(gc-benoist|wm-v3|cm)-", d["old_id"]):
            continue
        seen.add(pid)
        person = "philippe" if "PHILIPPE" in v else "felix" if "FELIX" in v else "coauthor"
        recs.append({"gid": d["old_id"], "pid": pid, "set": "coauthor" if person == "coauthor" else "deferred", "person": person})
    overlaps = {}
    clean_pids = {r["pid"] for r in recs if r["set"] == "clean14"}
    for d in load_json("data/collection/deferred-resolution.json")["deferred"]:
        pid = pageid_of(d["old_id"])
        if d["gemini_verdict"].startswith("CONFIRMED") and pid in clean_pids and re.match(r"(gc-benoist|wm-v3)-", d["old_id"]):
            overlaps[d["old_id"]] = f"cm-{pid} (same Commons page, counted once)"
    pages = commons([r["pid"] for r in recs])
    print(f"metadata for {len(pages)}/{len(recs)} pages", flush=True)
    results = []
    for r in recs:
        results.append(assess(r, pages.get(r["pid"]), fund))
        print(r["gid"], results[-1]["verdict"], flush=True)
    # same sha1 across candidates = duplicate pair; keep the first
    first: dict[str, str] = {}
    for x in results:
        s = x.get("sha1")
        if s and s in first and x["verdict"] == "ADMIT":
            x["verdict"], x["reason"] = "HOLD_DUPLICATE", f"identical sha1 with {first[s]}"
        elif s:
            first.setdefault(s, x["gemini_id"])
    def stem(t):
        return re.sub(r"\d+|\W+", "", re.sub(r"\.(jpe?g|png)$", "", (t or "").replace("File:", ""), flags=re.I).lower())

    groups: dict[str, list[dict]] = {}
    for x in results:
        if x["verdict"] in ("ADMIT", "RECHECK_IMAGE"):
            groups.setdefault(stem(x.get("file")), []).append(x)
    for g in groups.values():
        if len(g) > 1:
            for x in g:
                x["flags"].append("possible same plate as " + ", ".join(y["gemini_id"] for y in g if y is not x) + " (similar file titles): decide before adding")
    counts: dict[str, int] = {}
    for x in results:
        counts[x["verdict"]] = counts.get(x["verdict"], 0) + 1
    out = {"version": 1, "source": "Wikimedia Commons API (imageinfo/extmetadata/categories)", "checked_on": time.strftime("%Y-%m-%d"),
           "rule": "ADMIT requires open licence + identity named in file metadata + image reachable + no fund duplicate; nothing is added to the fund by this script",
           "counts": counts, "intersections_removed": overlaps, "records": results}
    (ROOT / "data/collection/candidate-verification.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(counts)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
