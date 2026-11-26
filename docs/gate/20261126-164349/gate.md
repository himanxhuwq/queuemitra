# Release gate: FAIL ❌

Project: `queuemitra` · kind: `webapp` · run 20261126-164349 · routes: `/,/token/E-1,/queue,/staff`

| Step | Result | Detail |
|---|---|---|
| install | PASS | log: install.log |
| typecheck | PASS | log: typecheck.log |
| lint | PASS | log: lint.log |
| test | PASS | log: test.log |
| build | PASS | log: build.log |
| start | PASS | npm run start on http://localhost:3100 |
| inspect | PASS | log: inspect.log |
| e2e | FAIL | see e2e.log:   ✓   10 [chrome-desktop] › e2e/patient.spec.ts:53:3 › form booking › AC-07 9-digit phone and 1-letter name show inline errors and b |
| lighthouse | FAIL |  /: P74 A96 BP96 SEO100 (performance 74<90); /token/E-1: P83 A96 BP96 SEO100 (performance 83<90); /queue: P83 A96 BP100 SEO100 (performance 83<90); /staff: P86 A96 BP100 SEO60 (performance 86<90, seo 60<95); |
| audit | PASS | log: audit.log |
| secrets | PASS | no key patterns, no tracked .env |
| content | NOTE | no [[CONTENT]] placeholders left |

Logs and screenshots: `docs/gate/20261126-164349/`
