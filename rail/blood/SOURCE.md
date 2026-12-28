# railweb.wasm

Built from `web/main.blood` in [blood-rail-cli](https://github.com/jeevan516/blood-rail-cli) at commit `7c03450`
with `web/build.sh` (Blood compiler in the `blood-sandbox` container). Copied here by `scripts/copy-blood-wasm.sh`.

- size: 3288 bytes
- sha256: `cd16feedd3bd177d3c864228c5a0fd782b0c76cf2e7b78c9bf88fcb10c7943b5`
- exports: `catch_chance`, `minutes_for`, `fill_curve`, `blood_alloc`, `blood_free`; no imports
- checked against `rail.delaymodel.catch_probability` by `web/test/railweb.test.ts` (`npm test` in web/)
