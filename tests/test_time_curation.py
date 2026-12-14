"""Regression tests for deterministic regeneration of the museum timeline."""
import contextlib
import io
import json
import tempfile
import unittest
import warnings
from pathlib import Path
from unittest.mock import patch

from tools.world import build_time

ROOT = Path(__file__).resolve().parents[1]


class TimeCurationTest(unittest.TestCase):
    def test_rebuild_preserves_curator_content(self):
        expected = json.loads((ROOT / "book/time.json").read_text(encoding="utf-8"))
        with tempfile.TemporaryDirectory() as folder:
            tmp = Path(folder)
            (tmp / "book").mkdir()
            (tmp / "book/gallery.json").symlink_to(ROOT / "book/gallery.json")
            with (
                patch.object(build_time, "ROOT", tmp),
                patch.object(build_time, "CURATION", ROOT / "data/research/time/curation.json", create=True),
                contextlib.redirect_stdout(io.StringIO()),
                warnings.catch_warnings(record=True),
            ):
                self.assertEqual(build_time.main(), 0)
            rebuilt = json.loads((tmp / "book/time.json").read_text(encoding="utf-8"))
        self.assertEqual(len(rebuilt["sites"]), 30)
        self.assertEqual(sum(e["kind"] == "archive" for s in rebuilt["sites"] for e in s["eras"]), 5)
        self.assertEqual(rebuilt["sites"], expected["sites"])

    def test_curation_does_not_discard_new_generated_frames(self):
        def frame(img, kind):
            return {"img": img, "kind": kind}

        generated = [{"id": "a", "eras": [frame("new-then", "then"), frame("now", "now"), frame("new-now", "now")]}]
        curation = {"augment": {"a": {"eras": [frame("archive", "archive"), {**frame("now", "now"), "label": "2025"}]}}}
        rebuilt = build_time.apply_curation(generated, curation)
        self.assertEqual([e["img"] for e in rebuilt[0]["eras"]], ["new-then", "archive", "now", "new-now"])
        self.assertEqual(rebuilt[0]["eras"][2]["label"], "2025")

    def test_new_dated_frame_is_inserted_chronologically(self):
        authored = {"img": "a", "kind": "now", "year": 2025}
        generated = {"img": "b", "kind": "now", "year": 2001}
        rebuilt = build_time.apply_curation(
            [{"id": "site", "eras": [generated]}],
            {"augment": {"site": {"eras": [authored]}}},
        )
        self.assertEqual([e["img"] for e in rebuilt[0]["eras"]], ["b", "a"])

    def test_rights_change_stops_rebuild_and_url_change_is_visible(self):
        authored = {"img": "a", "kind": "now", "rights": "CC0", "url": "https://example.com/one"}
        args = {"augment": {"site": {"eras": [authored]}}}
        generated = {**authored, "rights": "link only"}
        with self.assertRaisesRegex(ValueError, "site.*rights"):
            build_time.apply_curation([{"id": "site", "eras": [generated]}], args)

        generated = {**authored, "url": "https://example.com/two"}
        with self.assertWarnsRegex(UserWarning, "site.*url"):
            rebuilt = build_time.apply_curation([{"id": "site", "eras": [generated]}], args)
        self.assertEqual(rebuilt[0]["eras"], [authored])

    def test_duplicate_manual_site_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "duplicate"):
            build_time.apply_curation([{"id": "a"}], {"add": [{"id": "a"}]})
