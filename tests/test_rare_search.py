# ruff: noqa: E501
from tools.world import search_rare_commons as sr


def test_new_candidates_drop_known_documents_other_persons_and_duplicates():
    rows = [{"pageid": 1, "title": "File:A.jpg"}, {"pageid": 2, "title": "File:B.jpg"}, {"pageid": 2, "title": "File:B.jpg"}, {"pageid": 3, "title": "File:book.pdf"},
            {"pageid": 4, "title": "File:Guillaume Philippe Benoist portrait.jpg"}, {"pageid": 5, "title": "File:C (1).jpg"}]
    out = sr.new_candidates(rows, {1})
    assert [c["pageid"] for c in out] == [2, 5]
    assert out[1]["url"].startswith("https://commons.wikimedia.org/wiki/File:C_(1).jpg")


def test_queries_are_a_small_fixed_list():
    assert len(sr.QUERIES) == 12 and len(set(sr.QUERIES)) == 12
