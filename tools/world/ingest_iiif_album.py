"""Convert a local IIIF Presentation manifest into ordered album intake records.

Rights and credit are retained as evidence. The script never downloads image bodies or changes the live gallery.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit

from tools.world.gallery_evidence import write_json


def label(value: object) -> str:
    if isinstance(value, str):
        return value
    if isinstance(value, list):
        return " · ".join(filter(None, (label(item) for item in value)))
    if isinstance(value, dict):
        if "@value" in value:
            return label(value["@value"])
        for lang in ("ru", "en", "fr", "none"):
            if lang in value:
                return label(value[lang])
        return next((label(item) for item in value.values() if item), "")
    return ""


def https(value: str | None) -> str | None:
    parsed = urlsplit(value or "")
    return value if parsed.scheme == "https" and parsed.hostname else None


def identifier(node: dict) -> str | None:
    return https(node.get("id") or node.get("@id"))


def image_bodies(canvas: dict, version: int):
    if version == 2:
        yield from (image["resource"] for image in canvas.get("images", []) if "resource" in image)
        return
    for page in canvas.get("items", []):
        for annotation in page.get("items", []):
            if annotation.get("motivation") != "painting":
                continue
            value = annotation.get("body", [])
            for body in value if isinstance(value, list) else [value]:
                if body.get("type") == "Choice":
                    yield from body.get("items", [])
                else:
                    yield body


def images(canvas: dict, version: int) -> list[dict]:
    result = []
    for body in image_bodies(canvas, version):
        if body.get("type", body.get("@type", "Image")) not in {"Image", "dctypes:Image"}:
            continue
        value = body.get("service", [])
        service = [identifier(item) for item in value if isinstance(item, dict)] if isinstance(value, list) else []
        if isinstance(value, dict):
            service = [identifier(value)]
        if identifier(body) or any(service):
            result.append({
                "image_url": identifier(body),
                "service_urls": list(dict.fromkeys(filter(None, service))),
                "rights_as_listed": body.get("rights") or body.get("license"),
            })
    return result


def album(manifest: dict, manifest_url: str | None = None) -> dict:
    source = https(manifest_url) or identifier(manifest)
    if not source:
        raise ValueError("An HTTPS manifest URL is required for provenance")
    if manifest.get("type") == "Manifest":
        version, canvases = 3, manifest.get("items", [])
    elif manifest.get("@type") in {"sc:Manifest", "Manifest"}:
        version, canvases = 2, [
            canvas for sequence in manifest.get("sequences", []) for canvas in sequence.get("canvases", [])
        ]
    else:
        raise ValueError("Expected a IIIF Presentation 2 or 3 manifest")
    if not canvases:
        raise ValueError("A manifest with ordered canvases is required")
    rights = manifest.get("rights") or manifest.get("license")
    credit = label(manifest.get("attribution")) or label(manifest.get("requiredStatement", {}).get("value"))
    plates = []
    seen = set()
    for canvas in canvases:
        ident = identifier(canvas)
        if not ident or ident in seen:
            continue
        seen.add(ident)
        plates.append({
            "n": len(plates) + 1,
            "title": label(canvas.get("label")),
            "record_url": ident,
            "width": canvas.get("width"), "height": canvas.get("height"),
            "rights_as_listed": canvas.get("rights") or canvas.get("license") or rights,
            "image_candidates": images(canvas, version),
            "attribution_status": "manifest_context_only",
        })
    if not plates:
        raise ValueError("Manifest does not contain any canvases with an HTTPS identifier")
    return {
        "title": label(manifest.get("label")), "iiif_presentation_version": version,
        "source_url": source, "rights_as_listed": rights, "credit_as_listed": credit,
        "metadata_as_listed": manifest.get("metadata", []),
        "coverage": {"canvases_total": len(canvases), "canvases_imported": len(plates)},
        "status": "intake_only_pending_curatorial_review",
        "plates": plates,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("--manifest-url")
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    data = album(json.loads(args.manifest.read_text(encoding="utf-8")), args.manifest_url)
    write_json(args.out, data)
    print(f"IIIF {data['iiif_presentation_version']} intake: {len(data['plates'])} canvases")


if __name__ == "__main__":
    main()
