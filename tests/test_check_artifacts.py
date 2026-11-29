from datetime import UTC, datetime

from tools.release import check_artifacts as ca

PINS = [{"name": "p1", "qa_run": 1, "artifact_id": 10, "guard_branch": "rollback/p1"}]


def art(i=10, expired=False, exp="2026-12-13T15:00:00Z", name=ca.NAME):
    return [{"id": i, "name": name, "expired": expired, "expires_at": exp}]


NOW = datetime(2026, 12, 1, tzinfo=UTC)


def test_alive_artifact_is_fine():
    assert ca.check(PINS, lambda r: art(), NOW, 5) == []


def test_close_to_expiry_missing_expired_and_changed_are_reported():
    assert "expires in 2 d" in ca.check(PINS, lambda r: art(exp="2026-12-03T15:00:00Z"), NOW, 5)[0]
    assert "no 'city-on-paper-vnext-preview'" in ca.check(PINS, lambda r: art(name="other"), NOW, 5)[0]
    assert "expired" in ca.check(PINS, lambda r: art(expired=True), NOW, 5)[0]
    assert "differs from PINS.json" in ca.check(PINS, lambda r: art(i=99), NOW, 5)[0]


def test_never_calls_anything_but_the_artifact_listing():
    seen = []
    ca.check(PINS, lambda r: seen.append(r) or art(), NOW, 5)
    assert seen == [1]
