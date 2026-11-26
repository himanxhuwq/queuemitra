# Code review 2: QueueMitra (phase V re-review, loop 2 of 2)

- **Reviewed commit:** `5caf770` (fixes since `64ed474`: backend `37a90ac` and `5caf770`, frontend `75bc20c`).
  Scope: the diff `64ed474..5caf770` plus every 🔴 from `code-1.md`.
- **Verdict: PASS, 0 🔴** (2 🟡 still open, 4 🟢)

## Check results

| Check | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm run lint` | PASS |
| `npm test` | PASS, 26/26 (new `limits.test.ts`, plus new store and agent cases) |
| `npm run build` | PASS |
| `npm audit --omit=dev --audit-level=high` | PASS, 0 vulnerabilities |
| Server | `npm start -- -p 3457`, no `GEMINI_API_KEY`, no `VERCEL`. Stopped after testing. |

## The four 🔴 from code-1, re-tested the same way

| id | Re-test | Result |
|---|---|---|
| R1 | Booked ENT for tomorrow (2026-11-27 09:30 IST) and got `E-6`. `GET /api/token/E-6` returns that token, with tomorrow's slot and `waiting`. Today's `E-1` is unchanged. | **Fixed** |
| R2 | Sent 9 messages (8 × 503, 1 × 429), then "chest pain", "accident, lots of bleeding", "বুকে ব্যথা", "सांस नहीं आ रही" and "I can’t breathe" (curly apostrophe). Every one got the 112 reply with `emergency: true` while the limit was used up. | **Fixed** |
| R3 | Signed out, `GET /api/staff/overview` answers `200 {"signedIn":false}` with no data. Staff actions still answer 401. Headless Chrome on `/`, `/queue`, `/staff` and `/token/E-2` logged **no console errors**. `StaffConsole.tsx:21-22` reads `signedIn` before it touches `departments`. | **Fixed** |
| R4 | Looped PINs 4300 to 4330 with a new `X-Forwarded-For` on every try: 5 × 401, then 429 for the rest. The PIN was **not** found. Staff login with `4321` worked again once the limit refilled. | **Fixed** |

## 🟡 from code-1

| id | Status |
|---|---|
| Y1 empty `messages` crash | **Fixed**: now a 400 (`contracts.ts:145` uses `.at(-1)?.`). |
| Y2 emergency words | **Fixed**: words are matched whole after normalising the text. "Does my shirt fits", "I accidentally booked…" and "এই বিষয়ে…" no longer trigger the emergency reply. |
| Y3 global Gemini cap | **Fixed**: `agentGlobal: 12`/min (`rate-limit.ts:15`), checked in `agent.ts:275`. |
| Y4 `test:e2e` script | **Open**: still missing from `package.json`. The gate needs it at Finish. Owner: frontend-dev (or the qa-engineer adds it with the e2e tests in phase VI). |
| Y5 StaffConsole signed-out check | **Fixed** in `75bc20c`. |
| Y6 guessable seed phones | **Fixed**: random digits (`store.ts:146`). |

## New or remaining findings

| id | severity | file:line | problem | why it matters (plain words) | fix | owner |
|---|---|---|---|---|---|---|
| Y4 | 🟡 | `app/package.json:5-11` | The `test:e2e` script is missing (carried over from code-1). | The gate's e2e step can't run, so Finish fails. | Add `"test:e2e": "playwright test"` and `@playwright/test` before phase VI ends. | frontend-dev |
| G5 | 🟢 | `src/server/staff-session.ts:106-116` | The new global lockout lets anyone lock staff login for 5 minutes with 10 wrong PINs, and even the right PIN is refused during that time. Staff already signed in keep their 8-hour session. | This is a fair trade for stopping brute force, and the README now says so (line 56). Just remember it: sign the staff screen in **before** the demo starts. | None needed for the demo. Phase 2: a longer PIN, or per-device lockout. | backend-dev |
| G6 | 🟢 | `src/server/http.ts:20-23` | Off Vercel, every visitor shares one rate-limit key (`"direct"`). | Nothing changes on localhost (it was already one key). On a public deploy that isn't Vercel, all visitors together get 8 agent messages and 10 bookings a minute. README line 63 explains it. | Deploy on Vercel, or set a trusted-proxy variable if another host is used. | backend-dev |
| G4 | 🟢 | `src/lib/contracts.ts:116` | `tokenCodeSchema` still allows only 1 to 3 digits. Codes now never repeat while the server runs, so a department passes 999 after a long run. | Not reachable in a demo. | `\d{1,4}`. | backend-dev |
| G2, G3 | 🟢 | `src/components/LanguageProvider.tsx:44-50`, `src/server/http.ts:55` | Still open from code-1 (private-mode language fallback; zod's English text for scripted too-big inputs). | Edge cases only. | As in code-1. | frontend-dev, backend-dev |

## Done well
- Every fix comes with a test (`limits.test.ts`, the tomorrow-booking case, emergencies while rate-limited),
  and the emergency path now runs before any limit and never costs a Gemini call.
- The two halves of R3 landed together with a typed `signedIn` union, so the signed-out staff page can't
  crash on missing data.
