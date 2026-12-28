# railweb.wasm

Built from `web/main.blood` in [blood-rail-cli](https://github.com/jeevan516/blood-rail-cli) at commit `7bc0911`
with `web/build.sh` (Blood compiler in the `blood-sandbox` container). Copied here by `scripts/copy-blood-wasm.sh`.

- size: 3453 bytes
- sha256: `599d197e2eeca5c5c174a5620f23e19699d6265350b9deb82cb3e4cf30a77396`
- exports: `catch_chance`, `minutes_for`, `fill_curve`, `blood_alloc`, `blood_free`; no imports
- checked against `rail.delaymodel.catch_probability` by `web/test/railweb.test.ts` (`npm test` in web/)
