# Project: Live demos

_Last updated: 28 Dec 2026_

## Project

- **Name**: live-demos, public repo `jeevan516/live-demos`, served by GitHub Pages at
  https://jeevan516.github.io/live-demos/.
- **Problem**: most projects need Docker, local models or API keys, so a recruiter or teacher cannot try them.
  Hosting the real services costs money and exposes keys.
- **Data**: no own data. Each demo is a static build from its project: live public APIs in the browser (flood),
  snapshots of the running apps (electricity, rail) and recorded real answers or agent runs (the others).
- **Goal**: one link per project that works without a server, is honest about what is live and what is recorded,
  and loads nothing it does not need.

## Approach

1. Each project builds a `demo-dist/` (static, no server); its README says how.
2. `assemble.py` copies every `demo-dist` into a folder here (`flood`, `electricity`, `rail`, `northstar`,
   `strategy-lab`, `hybrid-desk`, `northstar-ops`) and adds a Content-Security-Policy meta tag per page that allows
   only the hosts that page needs (PEGELONLINE and Open-Meteo for flood, OpenStreetMap tiles for rail, nothing else
   for the rest), plus `no-referrer`. It finds a project cloned under another folder name (`ALIASES`) and runs on
   the Windows PC (`C:\Projects`) and the Mac (`~/Projects`), or `$PROJECTS_DIR` when set. Demos share one
   default policy; `DEMOS` lists only the extra hosts.
3. `check_demos.py` checks every page offline (CSP and no-referrer tags as assembled, referenced files exist,
   linked from the landing page); `tests/` holds pytest tests for both scripts.
4. `index.html` lists the demos with what is live and what is recorded.
5. Publish: branch, PR, merge to `main`; GitHub Pages serves `main`.
- History: started 16 Dec 2026 with five demos; Twin Desk (`hybrid-desk`) added later; Northstar ops assistant
  (`northstar-ops`, PR #1) and the modern-UI pass of flood, electricity and rail (PR #2) on 22 Dec. A Latin-1 middle
  dot in `index.html` was re-encoded as UTF-8.

## Results

| Check (23 Dec 2026) | Result |
|---|---|
| Demos online | 7 of 7 return HTTP 200, index 200 |
| Size on disk | flood 644 KB, electricity 2,776 KB, rail 3,544 KB, northstar 340 KB, strategy-lab 280 KB, hybrid-desk 312 KB, northstar-ops 208 KB, railplan 60 KB |
| Live data | flood only (PEGELONLINE, Open-Meteo, with a snapshot fallback); all others are snapshots or recorded runs |
| Pull requests | #1 northstar-ops, #2 capstone demo updates, both merged |
| `check_demos.py` | 8 demos, 0 problems; pytest 6 passed; bandit and gitleaks clean |

## Future engineering

- Run `check_demos.py` and pytest in GitHub Actions on every PR; add a browser check (each page loads, no console
  errors, no host outside its policy).
- Show the snapshot or recording date on every demo, not only on rail.
- Rebuild the snapshot demos on a schedule from the running apps so they do not go stale.
- Smaller electricity and rail builds (they are 3-4 MB, mostly data).
- Integrations: a new demo is one `DEMOS` line plus a card; candidates are the llm-deployment and letter-explainer
  projects (recorded runs only, no keys in the browser), and a shared `demos.json` that both `index.html` and the
  portfolio cards read so the list lives in one place.

## Update log

- 23 Dec 2026: first notes: seven demos online (all 200), sizes measured, run-info added for the hub.
- 23 Dec 2026: cleanup — security checks, duplicate code, CSP defaults shared in `assemble.py` (`PROJECTS_DIR`, clear errors), `check_demos.py` and pytest tests added, `.gitignore` added.
- 26 Dec 2026: `.warden.yml` gives Warden the test command (`uvx pytest -q`); its Linux check now runs the 5 tests (it reported "no suite").
- 28 Dec 2026: eighth demo `railplan/` (Blood compiled to WebAssembly, 52 KB). `build_csp` now replaces a base directive instead of repeating it; only this demo gets `'wasm-unsafe-eval'` (tests pin that every other demo keeps `script-src 'self'`). 8 demos checked, 6 tests pass.
- 28 Dec 2026: railplan: 'Play with Blood' block (live editor, commands).
- 28 Dec 2026: Rebuilt flood, electricity and rail after the Blood merges. flood, electricity and rail may now compile WebAssembly ('wasm-unsafe-eval', still no JS eval); electricity's map may load OpenStreetMap tiles (they were blocked). Checked in a browser: electricity and flood show "computed by Blood"; rail's Plan ahead card is hidden in demo mode, so the Blood slider shows only in the real app. check_demos 8/0, 6 tests.
- 28 Dec 2026: rebuilt railplan and rail after the bug-sweep merges (railweb.wasm 3,453 bytes, planner-exact odds; railplan page explains load failures); 8 demos checked, 6 tests pass.
- 28 Dec 2026 (late): Rebuilt electricity after the 48-hour merge (electricity-and-fuel #80): the demo now has a "48 hours" tab from a fresh snapshot (next48.json). check_demos 8/0, 6 tests.
- 29 Dec 2026: Rebuilt rail after its visual refresh (rail-delay-copilot #42): Blood colours, Anton titles, glass cards, key-number tiles in EN/DE. check_demos 8/0, 6 tests.
