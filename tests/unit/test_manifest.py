"""Phase 0 skeleton tests.

Standard library only: these run anywhere, including CI jobs that have not
installed the Home Assistant test harness yet. Integration-level tests
arrive with phase 3 (plan §8).
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
COMPONENT = ROOT / "custom_components" / "homepot"

#: The committed bundle must be a real build, not a stub.
MIN_PANEL_BUNDLE_BYTES = 1000

REQUIRED_MANIFEST_KEYS = (
    "domain",
    "name",
    "version",
    "codeowners",
    "config_flow",
    "single_config_entry",
    "documentation",
    "issue_tracker",
    "iot_class",
    "integration_type",
    "dependencies",
    "requirements",
)


def _load_json(path: Path) -> dict[str, Any]:
    result: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
    return result


def test_manifest_has_required_keys() -> None:
    """The manifest carries everything the plan §3 requires."""
    manifest = _load_json(COMPONENT / "manifest.json")
    for key in REQUIRED_MANIFEST_KEYS:
        assert key in manifest, f"manifest.json missing {key}"
    assert manifest["domain"] == "homepot"
    assert manifest["name"] == "HomePot"
    assert manifest["config_flow"] is True
    assert manifest["single_config_entry"] is True
    assert manifest["requirements"] == []
    assert manifest["iot_class"] == "calculated"
    assert manifest["integration_type"] == "service"
    for dependency in ("http", "frontend", "panel_custom"):
        assert dependency in manifest["dependencies"]


def test_manifest_keys_sorted() -> None:
    """hassfest requires: domain, name, then alphabetical order."""
    manifest = _load_json(COMPONENT / "manifest.json")
    keys = list(manifest)
    assert keys[:2] == ["domain", "name"]
    assert keys[2:] == sorted(keys[2:]), f"manifest keys unsorted: {keys}"


def test_hacs_json_names_project() -> None:
    """hacs.json matches the plan §3 minimum."""
    hacs = _load_json(ROOT / "hacs.json")
    assert hacs["name"] == "HomePot"
    assert hacs["homeassistant"] == "2026.12.0"


def test_panel_bundle_is_committed() -> None:
    """The built panel bundle is committed under www/ (plan §2)."""
    bundle = (COMPONENT / "www" / "homepot-panel.js").read_text(encoding="utf-8")
    assert "homepot-panel" in bundle
    assert len(bundle) > MIN_PANEL_BUNDLE_BYTES


def test_brand_icons_are_png() -> None:
    """brand/icon.png (256) and brand/icon@2x.png (512) exist as PNGs."""
    png_signature = b"\x89PNG\r\n\x1a\n"
    for name in ("icon.png", "icon@2x.png"):
        data = (COMPONENT / "brand" / name).read_bytes()
        assert data.startswith(png_signature), f"{name} is not a PNG"


def test_versions_are_consistent() -> None:
    """manifest and package.json carry the same version (release.yml pins the tag)."""
    manifest = _load_json(COMPONENT / "manifest.json")
    package = _load_json(ROOT / "frontend" / "package.json")
    assert manifest["version"] == package["version"]
    assert manifest["version"] != ""
