# ruff: noqa: E501
"""Cross-check of the Gemini resolution of the 43 deferred records and the 6 corrections against OUR fund and our gate results.
Nothing is applied: the output is a review table (data/collection/deferred-resolution.json) with, per record, the verdict, whether the work is already in the fund
(and under which id), whether our gate held it and why, and a suggested next step that a person confirms.
in: data/research/benoist/gemini-collector/stage1/data/02_*.json, book/gallery.json, data/research/benoist/gpt-master/held.json"""
from __future__ import annotations

import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def core(x: str) -> str:
    return re.sub(r"^(gm-|bx-|oa-|ms-|bs-)?(wm-v3-|gc-benoist-|va-|cm-|commons-|parismusees-)?", "", str(x))


def main() -> int:
    d = json.loads((ROOT / "data/research/benoist/gemini-collector/stage1/data/02_deferred_and_attribution_audit_resolution.json").read_text(encoding="utf-8"))
    fund = {w["id"]: w for w in json.loads((ROOT / "book/gallery.json").read_text(encoding="utf-8"))["works"]}
    by_core: dict[str, list[str]] = {}
    for i in fund:
        by_core.setdefault(core(i), []).append(i)
    held = {core(h["src_id"]): h for h in json.loads((ROOT / "data/research/benoist/gpt-master/held.json").read_text(encoding="utf-8"))["records"]}
    rows = []
    for r in d["resolvedDeferred"]:
        c = core(r["oldId"])
        ids = by_core.get(c, [])
        v = r["verdict"]
        nxt = ("keep out: homonym, not Philippe or Félix Benoist" if v.startswith("REJECTED") else "keep out of Benoist collections: co-author or other album" if "COAUTHOR" in v else "stay deferred: surname only, needs the signature on the print" if "KEEP_DEFERRED" in v
               else ("already in the fund: confirm the person and roles on the work page" if ids else "candidate for the fund: needs image, licence from the file metadata and duplicate check"))
        rows.append({"old_id": r["oldId"], "title": r.get("title"), "gemini_verdict": v, "evidence_url": r.get("evidenceUrl"), "in_fund_as": ids, "our_gate_held_it": held.get(c, {}).get("held_because"), "suggested_next_step": nxt})
    fixes = []
    for r in d["oldBenoist203ErrorsFixed"]:
        ids = by_core.get(core(r["oldId"]), [])
        fixes.append({"old_id": r["oldId"], "error_type": r.get("errorType"), "resolution": r.get("resolution"), "in_fund_as": ids, "fund_labels": [fund[i]["a"][:70] for i in ids]})
    out = {"verdict_counts": Counter(x["gemini_verdict"] for x in rows), "deferred": rows, "corrections": fixes}
    (ROOT / "data/collection/deferred-resolution.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(dict(out["verdict_counts"]), "| in fund:", sum(1 for x in rows if x["in_fund_as"]), "| candidates for the fund:", sum(1 for x in rows if x["suggested_next_step"].startswith("candidate")), "| corrections touching the fund:", sum(1 for x in fixes if x["in_fund_as"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
