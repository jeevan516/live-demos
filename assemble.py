"""Copy each project's demo-dist into <slug>/ and add a Content-Security-Policy meta tag. Run: python assemble.py"""
import re, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ALIASES = {"electricity-hours": "electricity-and-fuel"}  # Windows folder -> GitHub repo name (Mac clone)
P = Path("C:/Projects") if Path("C:/Projects").exists() else Path.home() / "Projects"  # Windows PC or Mac
BASE = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'"
DEMOS = {
    "flood": ("flood-early-warning", {"connect-src": "'self' https://www.pegelonline.wsv.de https://api.open-meteo.com", "img-src": "'self' data: blob:"}),
    "electricity": ("electricity-hours", {"connect-src": "'self'", "img-src": "'self' data: blob:"}),
    "rail": ("rail-delay-copilot", {"connect-src": "'self'", "img-src": "'self' data: blob: https://tile.openstreetmap.org"}),
    "northstar": ("rag-pipeline-project", {"connect-src": "'self'", "img-src": "'self' data: blob:"}),
    "strategy-lab": ("fine-tuning-with-rag-strategy", {"connect-src": "'self'", "img-src": "'self' data: blob:"}),
    "hybrid-desk": ("fine-tuning-rag-project", {"connect-src": "'self'", "img-src": "'self' data: blob:"}),
    "northstar-ops": ("Agents-project", {"connect-src": "'self'", "img-src": "'self' data: blob:"}),
}
only = set(sys.argv[1:])
for slug, (repo, extra) in DEMOS.items():
    if only and slug not in only:
        continue
    src = P / repo / "demo-dist"
    if not src.parent.exists():  # the same project cloned under another folder name on this computer
        src = P / ALIASES.get(repo, repo) / "demo-dist"
    dst = ROOT / slug
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(src, dst)
    csp = BASE + "; " + "; ".join(f"{k} {v}" for k, v in extra.items())
    idx = dst / "index.html"
    html = idx.read_text(encoding="utf-8")
    html = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>\s*', "", html)
    html = html.replace("<head>", f'<head>\n    <meta http-equiv="Content-Security-Policy" content="{csp}">\n    <meta name="referrer" content="no-referrer">', 1)
    idx.write_text(html, encoding="utf-8", newline="\n")
    print(slug, sum(f.stat().st_size for f in dst.rglob("*") if f.is_file()) // 1024, "KB")
