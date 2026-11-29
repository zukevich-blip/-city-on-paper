"""Daily check that the rollback artifacts recorded in docs/release/PINS.json are still alive (stdlib only, read-only).

  python tools/release/check_artifacts.py --repo owner/name [--days 5]      needs GITHUB_TOKEN (read access to Actions)

Exit 1 when any pinned artifact is missing, expired, or expires within --days. It never deploys and never re-runs anything;
it only reports, so a person decides (renewal: re-run QA on the guard branch, see docs/release/ROLLBACK.md).
"""
from __future__ import annotations

import json
import os
import sys
import urllib.request
from datetime import UTC, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
NAME = "city-on-paper-vnext-preview"


def api(repo: str, path: str, token: str) -> dict:
    req = urllib.request.Request(f"https://api.github.com/repos/{repo}/{path}", headers={"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json", "User-Agent": "cop-artifact-check"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())


def check(pins: list[dict], fetch, now: datetime, days: int) -> list[str]:
    """fetch(run_id) -> list of artifact dicts. Returns problems (empty = all fine)."""
    bad = []
    for p in pins:
        arts = [a for a in fetch(p["qa_run"]) if a["name"] == NAME]
        if not arts:
            bad.append(f"{p['name']}: no '{NAME}' artifact for run {p['qa_run']}")
            continue
        a = arts[0]
        if a.get("expired"):
            bad.append(f"{p['name']}: artifact {a['id']} expired")
            continue
        left = (datetime.fromisoformat(a["expires_at"].replace("Z", "+00:00")) - now).days
        if a["id"] != p["artifact_id"]:
            bad.append(f"{p['name']}: artifact id {a['id']} differs from PINS.json ({p['artifact_id']})")
        if left <= days:
            bad.append(f"{p['name']}: artifact expires in {left} d ({a['expires_at'][:10]}); renew by re-running QA on {p['guard_branch']}")
    return bad


def main(argv: list[str]) -> int:
    repo = argv[argv.index("--repo") + 1] if "--repo" in argv else os.environ.get("GITHUB_REPOSITORY", "")
    days = int(argv[argv.index("--days") + 1]) if "--days" in argv else 5
    token = os.environ.get("GITHUB_TOKEN", "")
    if not repo or not token:
        print("need --repo and GITHUB_TOKEN")
        return 2
    pins = json.loads((ROOT / "docs/release/PINS.json").read_text(encoding="utf-8"))["pins"]
    problems = check(pins, lambda run: api(repo, f"actions/runs/{run}/artifacts", token)["artifacts"], datetime.now(UTC), days)
    for x in problems:
        print("PROBLEM", x)
    print("all rollback artifacts are alive" if not problems else f"{len(problems)} problem(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
