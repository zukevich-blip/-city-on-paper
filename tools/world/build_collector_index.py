"""Build a compact, local Benoist photograph search index from displayed derivatives."""
import base64
import json

import cv2

from tools.world.build_catalogue_routes import BOOK, routes
from tools.world.gallery_evidence import difference_hash, local_file


def main():
    ids = set(routes())
    for album in (BOOK / "library").glob("*.json"):
        for plate in json.loads(album.read_text()).get("plates", []):
            ids.update(copy["fund"] for copy in plate.get("variants", []) if copy.get("fund"))
    rows = []
    detector = cv2.ORB_create(240)
    for item in json.loads((BOOK / "gallery.json").read_text())["works"]:
        if item["id"] not in ids and not item["id"].startswith("al-p"):
            continue
        source = local_file(BOOK, item["i"])
        if not source:
            continue
        gray = cv2.imread(str(source), cv2.IMREAD_GRAYSCALE)
        if gray is None:
            continue
        h, w = gray.shape
        scale = min(1, 1000 / max(h, w))
        if scale < 1:
            gray = cv2.resize(gray, (round(w * scale), round(h * scale)), interpolation=cv2.INTER_AREA)
        _, features = detector.detectAndCompute(gray, None)
        if features is None:
            continue
        preview = local_file(BOOK, item["th"]) or source
        rows.append({
            "id": item["id"], "title": item["t"], "image": item["i"],
            "preview": preview.relative_to(BOOK).as_posix(),
            "hash": f"{difference_hash(preview):016x}",
            "orb": base64.b64encode(features.tobytes()).decode(),
        })
    result = {"version": 1, "rows": rows}
    target = BOOK / "collector/index.json"
    target.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"{len(rows)} works, {target.stat().st_size} bytes")


if __name__ == "__main__":
    main()
