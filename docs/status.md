# QueueMitra: project status

Slug: `queuemitra` · started 2026-11-26 · kind: _(set by product-manager in `forge.json`)_ · size: _(S | M | L)_

The lead updates this file after every stage. One line per event, newest at the bottom.
State: ⏳ to do · 🔄 running · ✅ done · ⏭ skipped for this size (say why in the log).

| Stage | Owner | State | Output |
|---|---|---|---|
| 0 Reference pack | inspiration-scout ×4 | ⏳ | `docs/inspiration/board.html` |
| 1 Picks + spec | product-manager | ⏳ | `docs/inspiration/picks.json`, `PRODUCT.md`, `docs/spec.md`, `forge.json` |
| G1 Spec sign-off | Himanshu | ⏳ | |
| 2 Architecture + scaffold | architect (side by side with 3) | ⏳ | `docs/architecture.md`, `app/` |
| 3 UX + design directions | art-director | ⏳ | `docs/ux.json`, `docs/directions/index.html` |
| G2 Direction pick | Himanshu | ⏳ | |
| 4 Design system | art-director | ⏳ | `app/DESIGN.md`, tokens |
| 3b Parts list | library-scout | ⏳ | `docs/libraries.json`, `docs/libraries/index.html` |
| 5 Build | frontend-dev ∥ backend-dev | ⏳ | `app/` |
| Home page check | Himanshu | ⏳ | `docs/reviews/home@1440.png`, `docs/questions/home.md` |
| Code review | code-reviewer | ⏳ | `docs/reviews/code-<n>.md` |
| 6 Testing | design-critic (UI) ∥ qa-engineer (UX) | ⏳ | `docs/reviews/design-<n>.md`, `qa-<n>.md`, journey videos |
| 7 Security (M, L) | security-reviewer | ⏳ | `docs/reviews/security-<n>.md` |
| Fix loops (max 2 each) | owners | ⏳ | |
| Final gate | Lead | ⏳ | `docs/gate/latest.md` |
| Handover note + Downloads | Lead | ⏳ | `docs/handover/HANDOVER.md` |
| G3 Final approval (asked after every delivery) | Himanshu | ⏳ | |
| **Shipped** | | ⏳ | |

## Rounds
Change requests after the first delivery, one file each in `docs/rounds/<n>.md`.

| Round | Asked | Reviews | Gate | Delivered | G3 answer |
|---|---|---|---|---|---|

## Log
- 2026-11-26 15:37 · Hackathon fast build: brief + docs/api.md (Lead), Next.js 16 scaffold, backend-dev ∥ frontend-dev launched. Scouts/PM/art-director skipped for time (idea and scope fixed by Himanshu).
- 2026-11-26 15:40 · Himanshu: run the proper roles, mass audience, 3 languages, very easy UX, unique design. Builders told (i18n + simple UX + voice-first); product-manager and art-director sprint launched in parallel. Scouts skipped (research done live; no time).
- 2026-11-26 15:43 · Product-manager done: 4 personas, 20 checks (AC-01–AC-20). Builder-relevant points routed to backend-dev and frontend-dev.
- 2026-11-26 15:50 · Art-director sprint done: 'Marigold Token' (the paper OPD slip, teal acts / marigold signals / ink reads; Anek + Noto for bn/hi/en). Tokens committed 7dbcb25; frontend told to switch.
- 2026-11-26 15:51 · Backend-dev done: 16 API routes, Gemini agent (gemini-3.5-flash-lite, 5 tools, emergency caught before Gemini), rate limits, CSP; typecheck/lint/20 tests/build pass. Not yet tested against real Gemini (no key).
- 2026-11-26 15:58 · Frontend-dev done: language chooser, home + agent + activity, 3-step form, token page, queue board, staff desk; bn/hi/en; Marigold tokens. Slot-date bug + staff 401 sent back to backend-dev.
- 2026-11-26 16:00 · Backend fix 37a90ac: token codes no longer repeat across days (cause of the 27th→26th bug); staff overview answers signedIn:false. 21 tests pass. Frontend asked to handle signedIn:false.
- 2026-11-26 16:00 · Code review 1: BLOCKED (4 red: R1 fixed, R3 fixing, R2 + R4 sent to backend-dev with 3 yellow). Heavy input: 30 parallel requests, no 500s; prompt injection can't reach staff actions; phones masked; cookie solid.
- 2026-11-26 16:03 · Frontend fix 75bc20c: /staff handles signedIn:false, 0 console errors. Demo from npm run build && npm start (dev server reloads while backend edits).
- 2026-11-26 16:03 · Backend fix 5caf770: R2 + R4 + 3 yellow fixed, 26 tests pass. All 4 red addressed; re-review next.
- 2026-11-26 16:06 · Code review 2: PASS, 0 red (1 yellow: test:e2e script). Phase VI testing started.
- 2026-11-26 16:14 · Design review 1: BLOCKED on 1 red (bn/hi header clipped at 375) + polish; sent to frontend-dev (no fake demo turn).
- 2026-11-26 16:18 · Frontend design fixes 328c92a (red #1 fixed + polish). Lint issue in QA's e2e/helpers.ts routed to QA.
- 2026-11-26 16:32 · QA 1: BLOCKED on 1 red (booking step 2 scrolls sideways on phones). 129/180 pass, all fails from that bug; AC-03/04/05/17 need the Gemini key; security checklist 0 FAIL. Fixes routed: frontend (min-w-0 + next free day), backend (per-device limits on laptop).
- 2026-11-26 16:34 · Backend 5288716: per-device rate limits (anonymous qm_device cookie) on laptop servers; global caps unchanged; 28 tests pass. Privacy note must mention this cookie.
- 2026-11-26 16:34 · Frontend fede9c4: QA red fixed (no sideways scroll at step 2) + next free day. Full lint passes.
- 2026-11-26 16:41 · QA 2: QA-1 red fixed; new red from the per-device fix (fake device cookie dodges booking limit). Loop 2 of 2: one small fix routed to backend (global booking/cancel cap), verified by SEC-16b.
- 2026-11-26 16:43 · Backend b15fd78: QA-2 red fixed (signed device ids + global 60/min booking and cancel caps); SEC-16b passes; 30 unit tests. All reviews at 0 red. Running the final gate.
- 2026-11-26 16:48 · Gate FAIL: e2e 139/140 (AC-07c on Safari desktop only), Lighthouse performance 74–86 (<90) and /staff SEO 60 (noindex staff page). Everything else PASS. App running on localhost:3000 for the demo; fixes held so a rebuild doesn't break the live server.
- 2026-11-26 16:53 · Himanshu: UI looks AI-generated/unfinished; wants VoiceVerse-level polish, the Gemini board as the hero, and an admin dashboard. 30 min left. Frontend + backend sent a 15-min redesign + /admin + stats.
- 2026-11-26 16:55 · Backend 4bea66b: /api/staff/stats for the admin dashboard; 31 tests pass.
- 2026-11-26 17:00 · Lead redesign (Himanshu asked for direct work, no agents): booking-first home, Gemini board below, /admin with token management + Gemini usage. Committed.
