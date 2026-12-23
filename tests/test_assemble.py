"""Run: uvx pytest -q   (from the repo root)"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from assemble import DEMOS, add_csp, build_csp  # noqa: E402
from check_demos import check_demo  # noqa: E402


def test_build_csp_uses_defaults_and_overrides():
    csp = build_csp({"img-src": "'self' https://tile.openstreetmap.org"})
    assert "connect-src 'self';" in csp
    assert csp.endswith("img-src 'self' https://tile.openstreetmap.org")
    assert "object-src 'none'" in csp


def test_every_demo_csp_keeps_scripts_self_only():
    for _repo, extra in DEMOS.values():
        assert "script-src 'self';" in build_csp(extra)


def test_add_csp_replaces_existing_tag_once():
    html = '<html><head><meta http-equiv="Content-Security-Policy" content="old">\n<title>x</title></head></html>'
    out = add_csp(html, "default-src 'self'")
    assert out.count("Content-Security-Policy") == 1
    assert 'content="default-src \'self\'"' in out
    assert '<meta name="referrer" content="no-referrer">' in out


def test_check_demo_flags_missing_csp_and_files(tmp_path):
    (tmp_path / "demo").mkdir()
    (tmp_path / "demo" / "index.html").write_text('<head></head><script src="app.js"></script>', encoding="utf-8")
    problems = check_demo("demo", {}, root=tmp_path)
    assert any("CSP" in p for p in problems)
    assert any("app.js" in p for p in problems)


def test_check_demo_passes_assembled_page(tmp_path):
    (tmp_path / "demo").mkdir()
    (tmp_path / "demo" / "app.js").write_text("", encoding="utf-8")
    html = add_csp('<head></head><script src="app.js"></script>', build_csp({}))
    (tmp_path / "demo" / "index.html").write_text(html, encoding="utf-8")
    assert check_demo("demo", {}, root=tmp_path) == []
