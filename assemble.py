"""Copy each project's demo-dist into <slug>/ and add a Content-Security-Policy meta tag.

Run: python assemble.py [slug ...]        (no slug: every demo)
Projects folder: $PROJECTS_DIR, else C:/Projects (Windows PC), else ~/Projects (Mac).
Add a demo: one line in DEMOS (slug -> project folder, plus any hosts its page needs), then add it to index.html.
"""
import os
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ALIASES = {"electricity-hours": "electricity-and-fuel"}  # Windows folder -> GitHub repo name (Mac clone)
BASE = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'"
DEFAULT_EXTRA = {"connect-src": "'self'", "img-src": "'self' data: blob:"}
DEMOS = {
    "flood": ("flood-early-warning", {"script-src": "'self' 'wasm-unsafe-eval'", "connect-src": "'self' https://www.pegelonline.wsv.de https://api.open-meteo.com"}),
    "electricity": ("electricity-hours", {"script-src": "'self' 'wasm-unsafe-eval'", "img-src": "'self' data: blob: https://tile.openstreetmap.org"}),
    "rail": ("rail-delay-copilot", {"script-src": "'self' 'wasm-unsafe-eval'", "img-src": "'self' data: blob: https://tile.openstreetmap.org"}),
    "northstar": ("rag-pipeline-project", {}),
    "strategy-lab": ("fine-tuning-with-rag-strategy", {}),
    "hybrid-desk": ("fine-tuning-rag-project", {}),
    "northstar-ops": ("Agents-project", {}),
    # Blood compiled to WebAssembly: may compile wasm ('wasm-unsafe-eval'), still no JS eval or inline script
    "railplan": ("blood-rail-cli", {"script-src": "'self' 'wasm-unsafe-eval'"}),
}
CSP_META = re.compile(r'<meta http-equiv="Content-Security-Policy"[^>]*>\s*')


def projects_dir() -> Path:
    if os.environ.get("PROJECTS_DIR"):
        return Path(os.environ["PROJECTS_DIR"]).expanduser()
    return Path("C:/Projects") if Path("C:/Projects").exists() else Path.home() / "Projects"


def build_csp(extra: dict) -> str:
    """BASE plus connect-src/img-src: the defaults, overridden per demo. An override of a BASE directive
    replaces it in place (a repeated directive would be ignored by the browser)."""
    directives = dict(d.split(" ", 1) for d in BASE.split("; "))
    directives.update(DEFAULT_EXTRA)
    directives.update(extra)
    return "; ".join(f"{k} {v}" for k, v in directives.items())


def add_csp(html: str, csp: str) -> str:
    """Replace any existing CSP meta tag with ours and add no-referrer, right after <head>."""
    html = CSP_META.sub("", html)
    meta = f'<head>\n    <meta http-equiv="Content-Security-Policy" content="{csp}">\n    <meta name="referrer" content="no-referrer">'
    return html.replace("<head>", meta, 1)


def find_demo_dist(base: Path, repo: str) -> Path:
    src = base / repo / "demo-dist"
    if not src.parent.exists():  # the same project cloned under another folder name on this computer
        src = base / ALIASES.get(repo, repo) / "demo-dist"
    return src


def assemble(slug: str, repo: str, extra: dict, base: Path) -> None:
    src = find_demo_dist(base, repo)
    if not (src / "index.html").exists():
        sys.exit(f"{slug}: no demo build at {src} (build the project's demo-dist first)")
    dst = ROOT / slug
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(src, dst)
    idx = dst / "index.html"
    idx.write_text(add_csp(idx.read_text(encoding="utf-8"), build_csp(extra)), encoding="utf-8", newline="\n")
    print(slug, sum(f.stat().st_size for f in dst.rglob("*") if f.is_file()) // 1024, "KB")


def main(argv: list[str]) -> None:
    only = set(argv)
    unknown = only - DEMOS.keys()
    if unknown:
        sys.exit(f"unknown demo(s): {', '.join(sorted(unknown))}; known: {', '.join(DEMOS)}")
    base = projects_dir()
    for slug, (repo, extra) in DEMOS.items():
        if not only or slug in only:
            assemble(slug, repo, extra, base)


if __name__ == "__main__":
    main(sys.argv[1:])
