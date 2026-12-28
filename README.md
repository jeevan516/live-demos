# Live demos

Static, serverless demos of Jeevan Dutta's projects, served by GitHub Pages at
https://jeevan516.github.io/live-demos/. The project repositories hold the source and the demo builds;
this repository only holds the built pages.

| Demo | Data |
|------|------|
| [flood/](flood/) Pegelwache Stade | live from PEGELONLINE and Open-Meteo in the browser; snapshot fallback |
| [electricity/](electricity/) Electricity and fuel | snapshot of the running app; assistant answers recorded |
| [rail/](rail/) Rail Delay Copilot | snapshot of the running app; copilot answers recorded; map tiles from OpenStreetMap |
| [railplan/](railplan/) railplan in Blood | odds computed live in the browser (Blood compiled to WebAssembly); forecasts are a snapshot of the rail planner |
| [northstar/](northstar/) Northstar RAG | recorded real runs of the built-in questions |
| [strategy-lab/](strategy-lab/) Strategy Lab | lessons run in the browser; answers recorded |
| [hybrid-desk/](hybrid-desk/) Twin Desk | recorded real answers (benchmark cases and live asks) of RAG vs RAG + LoRA |
| [northstar-ops/](northstar-ops/) Northstar ops assistant | recorded real agent runs (offline planner, local model, injected failures) replayed step by step |

Rebuild: build each project's `demo-dist` (see its README), then `python assemble.py [slug ...]`, which copies
it here and adds a Content-Security-Policy that allows only the hosts that page needs.
The projects folder is `$PROJECTS_DIR` if set, else `C:/Projects` (Windows) or `~/Projects` (Mac).

Check before you push: `python check_demos.py` (every demo has its CSP and no-referrer tags, the files its
page references exist, and the landing page links to it) and `uvx pytest -q` (tests for both scripts).

Add a demo: one line in `DEMOS` in `assemble.py` (slug, project folder, any extra hosts for
`connect-src`/`img-src`), a card in `index.html`, then run the two commands above.

Data: PEGELONLINE (WSV, DL-DE-Zero-2.0), Open-Meteo (CC BY 4.0), Energy-Charts, Tankerkönig (CC BY 4.0),
gtfs.de, DB Timetables, DWD via Bright Sky, © OpenStreetMap contributors.
