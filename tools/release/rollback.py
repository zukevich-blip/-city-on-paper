"""Reproducible rollback of the public museum to a recorded pin (stdlib only).

  python tools/release/rollback.py status                      current pin in publish-museum.yml and the recorded history
  python tools/release/rollback.py plan <name>                 exact steps for going back to <name>, including the re-run when its artifact has expired
  python tools/release/rollback.py expiry [--days N]           pins whose artifact expires within N days (default 5); exit 1 if any, with the renewal command
  python tools/release/rollback.py apply <name> [--run-id N]   rewrite publish-museum.yml to that pin (ref, EXPECTED_SHA, RUN_ID, provenance); you review and commit it to main

`apply` only edits the file; publishing still happens when the commit lands on main. A pin whose artifact expired needs a fresh green QA run on its
guard branch first: pass its id with --run-id.
"""
from __future__ import annotations

import json
import re
import sys
from datetime import UTC, date, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WF = ROOT / ".github/workflows/publish-museum.yml"
PINS = ROOT / "docs/release/PINS.json"
SHA = re.compile(r"^[0-9a-f]{40}$")


def load_pins() -> list[dict]:
    return json.loads(PINS.read_text(encoding="utf-8"))["pins"]


def current(text: str) -> tuple[str, str]:
    return re.search(r"EXPECTED_SHA=([0-9a-f]{40})", text)[1], re.search(r"RUN_ID=(\d+)", text)[1]


def find(name: str) -> dict:
    for p in load_pins():
        if p["name"] == name:
            if not SHA.match(p["ref"]):
                raise SystemExit(f"pin {name}: ref is not a 40-hex SHA")
            return p
    raise SystemExit(f"unknown pin {name!r}; known: {', '.join(p['name'] for p in load_pins())}")


def rewrite(text: str, ref: str, run_id: int) -> str:
    """Replace the three SHA places and the two run-id places; refuses a file that does not look like the publish workflow."""
    old_sha, old_run = current(text)
    if text.count(old_sha) != 3 or text.count(old_run) != 2:
        raise SystemExit("publish-museum.yml no longer has the expected 3 SHA / 2 run-id places; edit it by hand")
    return text.replace(old_sha, ref).replace(old_run, str(run_id))


def expired(p: dict) -> bool:
    return date.fromisoformat(p["artifact_expires"]) <= datetime.now(UTC).date()


def main(argv: list[str]) -> int:
    cmd = argv[1] if len(argv) > 1 else "status"
    if cmd == "status":
        sha, run = current(WF.read_text(encoding="utf-8"))
        print(f"live pin: ref {sha}, QA run {run}")
        for p in load_pins():
            print(f"- {p['name']}: {p['ref'][:8]} run {p['qa_run']} artifact until {p['artifact_expires']}{' (EXPIRED)' if expired(p) else ''} - {p['what']}")
        return 0
    if cmd == "expiry":
        days = int(argv[argv.index("--days") + 1]) if "--days" in argv else 5
        today = datetime.now(UTC).date()
        soon = [p for p in load_pins() if (date.fromisoformat(p["artifact_expires"]) - today).days <= days]
        for p in soon:
            left = (date.fromisoformat(p["artifact_expires"]) - today).days
            print(f"{p['name']}: artifact expires {p['artifact_expires']} ({left} d). Renew: re-run QA on {p['guard_branch']} (Actions > City on Paper vNext QA > Run workflow), then record the new run in PINS.json")
        if not soon:
            print(f"all recorded artifacts live for more than {days} days")
        return 1 if soon else 0
    if cmd in ("plan", "apply"):
        p = find(argv[2])
        rid = int(argv[argv.index("--run-id") + 1]) if "--run-id" in argv else p["qa_run"]
        if cmd == "plan":
            print(f"Rollback to {p['name']} ({p['ref'][:8]}):")
            if expired(p) and rid == p["qa_run"]:
                print(f"1. The artifact of run {p['qa_run']} expired on {p['artifact_expires']}. Re-run QA on the guard branch (GitHub: Actions > City on Paper vNext QA > Run workflow > branch {p['guard_branch']};")
                print(f"   or `gh workflow run qa-city-on-paper.yml --ref {p['guard_branch']}`). Wait for success and note the new run id; the job `Publish ... preview` does not run on that branch.")
                print(f"2. python tools/release/rollback.py apply {p['name']} --run-id <new run id>")
            else:
                print(f"1. Artifact of run {rid} is recorded as valid until {p['artifact_expires']}; confirm: gh api repos/<owner>/<repo>/actions/runs/{rid}/artifacts --jq '.artifacts[]|select(.name==\"city-on-paper-vnext-preview\")|.expired'")
                print(f"2. python tools/release/rollback.py apply {p['name']}" + ("" if rid == p["qa_run"] else f" --run-id {rid}"))
            print("3. Review the diff, commit .github/workflows/publish-museum.yml to main (this is the rollback publication), watch the 'Deploy verified public museum' run.")
            print("4. Verify: <site>/PUBLIC_DEMO_REVISION.json shows source_revision = the pin ref and qa_run = the run id.")
            return 0
        WF.write_text(rewrite(WF.read_text(encoding="utf-8"), p["ref"], rid), encoding="utf-8")
        print(f"publish-museum.yml now pins {p['ref']} with QA run {rid}. Review `git diff` and commit it to main to roll back.")
        return 0
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv))
