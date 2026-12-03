"""Build the scientific catalogue's compact fund-to-sheet route index."""
import json
from pathlib import Path

BOOK = Path(__file__).resolve().parents[2] / "book"


def routes():
    sheets = json.loads((BOOK / "benoist-sheets.json").read_text())["sheets"]
    gallery = json.loads((BOOK / "gallery.json").read_text())["works"]
    native = {"bs-" + sheet["id"]: sheet["id"] for sheet in sheets}
    return {
        work["id"]: native.get(work["id"], work["id"])
        for work in gallery
        if work["id"] in native or work["set"] == "benoist"
    }


if __name__ == "__main__":
    path = BOOK / "catalogue/sheet-routes.json"
    path.write_text(json.dumps(routes(), sort_keys=True, separators=(",", ":")) + "\n")
