"""Offline check of the built demos. Run: python check_demos.py   (exit code 1 on any problem)

For every demo in assemble.DEMOS it checks that:
- <slug>/index.html exists and carries exactly one CSP meta tag, equal to what assemble.py writes;
- the no-referrer meta tag is there;
- every local file the page references (src=/href=) exists;
- the landing page links to it.
"""
import re
import sys
from pathlib import Path

from assemble import DEMOS, ROOT, build_csp

REF = re.compile(r'(?:src|href)="([^"#?]+)')
CSP = re.compile(r'<meta http-equiv="Content-Security-Policy" content="([^"]*)"')


def check_demo(slug: str, extra: dict, root: Path = ROOT) -> list[str]:
    idx = root / slug / "index.html"
    if not idx.exists():
        return [f"{slug}: index.html missing"]
    html = idx.read_text(encoding="utf-8")
    problems = []
    csps = CSP.findall(html)
    if csps != [build_csp(extra)]:
        problems.append(f"{slug}: expected one CSP meta tag matching assemble.py, found {len(csps)}")
    if '<meta name="referrer" content="no-referrer">' not in html:
        problems.append(f"{slug}: no-referrer meta tag missing")
    for ref in REF.findall(html):
        if re.match(r"^(https?:|data:|mailto:|//)", ref):
            continue
        target = (idx.parent / ref.lstrip("/")) if not ref.startswith("/") else (root / ref.lstrip("/"))
        if not target.exists():
            problems.append(f"{slug}: index.html references missing file {ref}")
    return problems


def check_landing(root: Path = ROOT) -> list[str]:
    html = (root / "index.html").read_text(encoding="utf-8")
    return [f"index.html: no link to {slug}/" for slug in DEMOS if f'href="{slug}/"' not in html]


def main() -> int:
    problems = check_landing()
    for slug, (_repo, extra) in DEMOS.items():
        problems += check_demo(slug, extra)
    for p in problems:
        print(p)
    print(f"{len(DEMOS)} demos checked, {len(problems)} problem(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
