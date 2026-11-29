"""The rollback tool rewrites exactly the pin places of the publish workflow, refuses anything else and is idempotent."""
import re
from datetime import date, timedelta
from pathlib import Path

import pytest

from tools.release import rollback

ROOT = Path(__file__).resolve().parents[1]


def test_rewrite_changes_only_the_pin_places_and_is_reversible():
    text = rollback.WF.read_text(encoding="utf-8")
    sha, run = rollback.current(text)
    pins = {p["name"]: p for p in rollback.load_pins()}
    old = pins["museum-live-20261123"]
    back = rollback.rewrite(text, old["ref"], old["qa_run"])
    assert rollback.current(back) == (old["ref"], str(old["qa_run"]))
    assert back.count(old["ref"]) == 3 and back.count(str(old["qa_run"])) == 2
    again = rollback.rewrite(back, sha, int(run))
    assert again == text  # going back and forth is lossless
    diff = [(a, b) for a, b in zip(text.splitlines(), back.splitlines(), strict=True) if a != b]
    assert len(diff) == 5 and all(re.search(r"[0-9a-f]{40}|\d{8,}", a) for a, _ in diff)


def test_pins_are_well_formed_and_unknown_pins_are_refused():
    for p in rollback.load_pins():
        assert re.fullmatch(r"[0-9a-f]{40}", p["ref"]) and p["guard_branch"].startswith("rollback/") and p["qa_run"] > 0
    with pytest.raises(SystemExit):
        rollback.find("no-such-pin")


def test_a_workflow_that_changed_shape_is_not_edited_blindly(tmp_path):
    text = rollback.WF.read_text(encoding="utf-8").replace("RUN_ID=", "RUN=")
    with pytest.raises((SystemExit, TypeError)):
        rollback.rewrite(text, "a" * 40, 1)


def test_status_and_plan_run(capsys):
    assert rollback.main(["x", "status"]) == 0
    assert rollback.main(["x", "plan", "museum-live-20261123"]) == 0
    out = capsys.readouterr().out
    assert "live pin" in out and "Rollback to museum-live-20261123" in out


def test_expiry_command_flags_pins_close_to_expiry(capsys, monkeypatch):
    pins = rollback.load_pins()
    soonest = min(date.fromisoformat(p["artifact_expires"]) for p in pins)

    class FakeDT(rollback.datetime):
        @classmethod
        def now(cls, tz=None):
            return rollback.datetime(soonest.year, soonest.month, soonest.day, tzinfo=tz) - timedelta(days=2)

    monkeypatch.setattr(rollback, "datetime", FakeDT)
    assert rollback.main(["x", "expiry", "--days", "5"]) == 1
    assert "Renew: re-run QA on rollback/" in capsys.readouterr().out
    assert rollback.main(["x", "expiry", "--days", "1"]) == 0
