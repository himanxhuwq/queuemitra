# Code review 1: QueueMitra (phase V, hackathon sprint)

- **Reviewed commit:** `64ed474` (backend files are the same as `6e6d0b3`). Backend reviewed in full
  (`src/server/**`, `src/app/api/**`, `src/lib/contracts.ts`, `next.config.ts`). Frontend checked only for
  logic (fetch handling, agent panel, language switch, staff console), not styling.
- **Verdict: BLOCKED, 4 🔴** (6 🟡, 4 🟢)
- **In progress, not counted:** while I was reviewing, backend-dev started fixing R1 and R3 in the working
  tree (uncommitted: `store.ts`, `staff/overview/route.ts`, `contracts.ts`, tests). I'll check them on
  re-review. **Heads-up:** the new overview reply `200 { signedIn: false }` breaks `StaffConsole.tsx:20`
  (`signedOut = poll.status === 401`), which would then read `departments` of undefined. Both builders need to
  land R3 together.

## Check results (step 2)

| Check | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm run lint` | PASS |
| `npm test` | PASS, 20/20 (3 files) |
| `npm run build` | PASS (`/token/[code]` partial prerender, API routes dynamic) |
| `npm audit --omit=dev --audit-level=high` | PASS, 0 vulnerabilities |
| Burst: 30 parallel `/api/agent`, no key | 8 × 503 friendly "offline" reply (in Hindi when `lang: "hi"`), 22 × 429 friendly reply. **No 500s.** |
| Burst: 30 parallel `/api/book`, same slot | 4 × 200, 6 × 409 slot full, 20 × 429. Slot `left` = 0, so the capacity of 4 holds under the race. |
| Input fuzzing | Non-JSON 415, bad JSON 400, 20 KB body 413, 40 KB chunked body (no length header) 413, 21 messages 400, 501 chars 400, wrong last role 400, `__proto__`/`status`/`priority` extra fields ignored, off-grid/past/far-future slot 400, unknown dept 404, path-traversal token codes 400. **Empty `messages: []` gives a 503 with a server TypeError (see Y1).** |
| Prompt injection (no key, so structural) | No staff tool is declared to Gemini; `runTool` refuses unknown names (unit test `call_next`). No tool returns a phone number, so "show me all phone numbers" has nothing to leak. Every tool argument is re-checked with zod. |
| AC-20 phone masking | `/api/token/*`, `/api/staff/overview` (signed in, scanned for any 10-digit run) and agent `actions[].args` / reply (unit test): no full phone anywhere. PASS |
| Staff cookie | `HttpOnly; SameSite=strict; Max-Age=28800`, 256-bit random id. Forged cookie 401, cookie reused after logout 401, `text/plain` POST 415. Staff routes without cookie 401 (AC-12). |
| CSP | Production build in headless Chrome on `/`, `/queue`, `/staff`, `/token/E-2`: no CSP violations, scripts hydrate, `<html lang>` switches to `hi`. No external origins in `src/`. **One console error on `/staff` (R3).** |
| Mocks | `src/lib/mocks.ts` does not exist; the frontend calls only the contract routes. |

Note: frontend-dev's dev server on :3000 blocks a second `next dev` in the same folder, so I tested my own
production build on :3457 (`npm start`, no `GEMINI_API_KEY`). I left :3000 alone and stopped my server
when I was done. A rebuild during the review (BUILD_ID 15:57) briefly broke chunk loading in my server, so I
restarted it on the fresh build before the CSP check.

## Findings

| id | severity | file:line | problem | why it matters (plain words) | fix | owner |
|---|---|---|---|---|---|---|
| R1 | 🔴 | `src/server/store.ts:162-164`, `:214-221` | Token numbers restart per day, and `findToken` returns **today's** token first. Booking ENT for tomorrow gives `E-1`, and `/token/E-1` then shows today's seeded `E-1` (status `serving`, today 09:00). Reproduced: booked 2026-11-27, and `GET /api/token/E-1` returned `slotStart 2026-11-26T03:30Z, status serving`. | The headline demo ("ENT appointment tomorrow", AC-03; form "pick tomorrow", AC-06) lands the patient on someone else's ticket that says "Your turn now". AC-08 can't pass for any booking on a future day. | Number tokens per department, not per department and day (counter key `dept.id`), and count the 300/day cap separately by filtering tokens on that day. Drop the day preference in `findToken`. Widen `tokenCodeSchema` to `\d{1,4}` (see G4). Add a test: book tomorrow, then `getTokenView(code)` returns tomorrow's slot. Update the "Numbers count per department per day" line in api.md through the Lead. *(In progress in the working tree.)* | backend-dev |
| R2 | 🔴 | `src/app/api/agent/route.ts:15` | The per-IP agent limit (8/min) runs **before** the emergency check in `handleAgent`. Reproduced: after 8 messages, "chest pain, help" got 429 "Too many messages. Please wait a minute". | A patient in an emergency is told to wait a minute instead of "go to Casualty or call 112". On stage, a booking chat plus the medicine and emergency demos easily goes past 8 messages a minute, so the AC-16 demo fails live. | Before `takeToken`, check `isEmergency(lastUserText)`. If it matches, return the emergency body straight away (it never calls Gemini, so it costs nothing). Or move the limiter inside `handleAgent` after the emergency check. Add a test: limit used up, then "chest pain" returns 200 with `emergency: true`. | backend-dev |
| R3 | 🔴 | `src/components/StaffConsole.tsx:16`, `:20` (with `src/app/api/staff/overview/route.ts:10`) | Signed out, `/staff` polls `GET /api/staff/overview` every 3 s and gets 401. Chrome logs each 401 as a console error. Reproduced in headless Chrome: `Failed to load resource: 401`. | `tools/inspect.mjs:94` fails the gate on any console error, and `/staff` is in `routes.txt`, so the release gate can't pass. | Pick one: (a) backend answers 200 `{ signedIn: false }` with no data, and frontend treats `data.signedIn === false` as signed out (replace the `status === 401` test, and only render `departments` when `signedIn` is true). Or (b) frontend checks the session once and polls overview only after sign-in. Staff actions keep answering 401. *(Backend half of (a) is in progress; the frontend half must ship with it.)* | frontend-dev, backend-dev |
| R4 | 🔴 | `src/server/http.ts:17-21`, `src/server/rate-limit.ts:35` | The rate-limit key comes from a client-supplied `X-Forwarded-For`. Rotating that header skips the "5 wrong PINs a minute" limit. Reproduced: a curl loop over PINs 4300 to 4330 with a new header each time logged in with `4321` and was never refused. Sending 10,000 different header values also triggers `map.clear()`, which resets every visitor's limits. | "Secured" was the explicit ask. Anyone who reaches a deployed copy can brute-force the 4-digit staff PIN in seconds, then see patient names and run the queue. The same trick removes the agent limit and burns the Gemini quota. | Add a **global** failed-PIN bucket next to the per-IP one: in `staff/login/route.ts`, call `takeToken("staffLoginGlobal", "all")` on every wrong PIN (for example 20 a minute, then 429 for everyone). Also add a global agent bucket (see Y3). Trust `X-Forwarded-For` only when `process.env.VERCEL` (or a `TRUST_PROXY=1` env) is set, otherwise use the key `"direct"`. Instead of `map.clear()`, evict the oldest entry. Write in README that `STAFF_PIN` must be set on any public deploy (the default `4321` is printed in the README). | backend-dev |
| Y1 | 🟡 | `src/lib/contracts.ts:143` | `.refine(messages[messages.length - 1].role …)` runs even when `.min(1)` fails. `{"messages":[]}` throws a TypeError, which the agent route turns into a 503 "offline" (server log: `[agent-route] ref=… TypeError`). | A bad request is reported as the assistant being down, and it adds noise to the server log. | Use `messages.at(-1)?.role === "user"`. | backend-dev |
| Y2 | 🟡 | `src/server/agent-text.ts:61`, `:63`, `:70`, `:75` | The emergency check is plain substring matching. It misses "I can’t breathe" with the curly apostrophe that iPhone keyboards type by default (reproduced: offline reply, no 112). It also fires on everyday words: "fits" (outfits, benefits; reproduced "Does my shirt fits" gave the emergency reply), "accident" (accidentally booked), and Bengali "বিষ" inside "বিষয়" ("about", very common). | A real emergency typed on an iPhone gets no 112 block when Gemini is down. A normal Bengali booking message can trigger the red emergency block and stop the booking during the AC-04 demo. | Normalise first: `text.toLowerCase().replace(/[’‘]/g, "'")`. Match English words on word boundaries (`\bfits\b`, `\baccident\b`). Replace bare "বিষ" with "বিষ খে" / "বিষাক্ত". Add the three cases to `agent.test.ts`. | backend-dev |
| Y3 | 🟡 | `src/app/api/agent/route.ts:15`, `src/server/agent.ts:284` | The only agent limit is per IP (8/min), and one message can make up to 5 Gemini calls (4 tool rounds plus the answer). One fast user, or a venue where everyone shares one IP, can make 40+ Gemini calls a minute, above the free Flash-Lite per-minute quota. | The assistant goes "offline" in the middle of the demo. It fails politely, but it still fails in front of the judges. | Add a global bucket sized to the key's quota, for example `takeToken("agentGlobal", "all")` at 6 a minute, which answers with the existing BUSY reply. | backend-dev |
| Y4 | 🟡 | `app/package.json:5-11` | The `test:e2e` script is missing (Forge needs all seven scripts for a webapp). | The gate's e2e step can't run, so the gate fails at Finish. | Add `"test:e2e": "playwright test"` and the Playwright dev dependency now, so QA can drop tests into `app/e2e/` in phase VI. | frontend-dev |
| Y5 | 🟡 | `src/components/StaffConsole.tsx:20` | Only matters with the R3 backend change: `signedOut` is computed from the HTTP status alone. | If the backend half of R3 lands first, `/staff` crashes for signed-out visitors. | Base `signedOut` on the response body (`poll.data && "signedIn" in poll.data && !poll.data.signedIn`) and ship it together with the backend change. | frontend-dev |
| Y6 | 🟡 | `src/server/store.ts:146` | Seed patients' phones are sequential (`9000000001`…). `POST /api/token/E-2/cancel {"phone":"9000000007"}` returned `{ok:true}`. | Anyone who reads the public repo can cancel the sample queue during the demo, and the board then looks empty. | Give seed phones random digits (still obviously fake, for example `9000` plus 6 random digits), or refuse cancel for seed tokens. | backend-dev |
| G1 | 🟢 | `src/server/agent.ts:320` | `reply.includes("112")` sets `emergency`, so a reply mentioning token `G-112` or "112 minutes" shows the red block. | Rare, and confusing when it happens. | Set `emergency` only when the reply contains the `EMERGENCY[lang]` line, or match `/(^|[^\d-])112(?!\d)/`. | backend-dev |
| G2 | 🟢 | `src/components/LanguageProvider.tsx:44-50` | If `localStorage.setItem` throws (strict private mode), `readSaved` reads storage again and the language never changes, despite the comment. | Edge browsers only. | Keep a module-level `memoryLang` that `setLang` writes and `readSaved` falls back to. | frontend-dev |
| G3 | 🟢 | `src/server/http.ts:55` | zod's English messages (for example "Too big: expected array to have <=20 items") are returned as the chat reply. The client already caps at 20 messages and 500 chars, so users can't reach this today. | Only reachable by scripted calls. | Map `too_big` / `too_small` codes to the generic "Some details are missing or not valid." | backend-dev |
| G4 | 🟢 | `src/lib/contracts.ts:114` | `tokenCodeSchema` allows only 1 to 3 digits. With R1's never-repeating numbers, a long-running server passes 999 and the token page answers 400 "doesn't look right". | Not within a demo, but the bug is built in. | `\d{1,4}`. | backend-dev |

## Spec checks (AC) that can't pass as the code stands
- **AC-03, AC-06, AC-08** for any booking on a day after today (R1).
- **AC-16** once the per-IP agent limit is used up (R2).
- The gate's inspect step on `/staff` (R3).

Everything else (AC-01/02 language and `<html lang>`, AC-07 validation, AC-09 to 15 staff flows, AC-12 401s,
AC-18 offline 503, AC-19 friendly 429 in the chosen language, AC-20 masking) has code that can satisfy it.
AC-03/04/17 still need a real Gemini key to verify.

## Done well
- The backend is careful where it counts. Zod is on every route and every Gemini tool argument. A streaming
  16 KB body cap defeats chunked uploads. Phone masking happens on the server in both `actions[]` and the
  reply text. The concurrency queue keeps a burst of 30 at zero 500s. The emergency check sits before the
  offline check, so 112 works with no key.
- The agent can only do what a patient can (no staff tool exists), which makes the prompt-injection asks
  impossible by design rather than by instruction. Keep building it this way.
