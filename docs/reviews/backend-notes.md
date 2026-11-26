# Backend notes (backend-dev, phase IV, hackathon speed mode)

## Contract decisions and small additions (api.md)
- Department ids: `GEN`, `ENT`, `ORTHO`, `PAED`, `EYE` (prefixes G, E, O, P, Y). Hours are long (8:00–21:00 at most)
  so today's slots are still bookable during an evening demo.
- `POST /api/agent` takes optional `lang: "en"|"hi"|"bn"` (Lead's addition). Its 429/503 bodies are
  `{ error, reply, actions: [] }` (type `AgentErrorResponse`) so the chat can always show `reply`.
- `POST /api/staff/priority` toggles priority and returns `{ ok: true, priority }` (type `StaffPriorityResponse`).
- `GET /api/staff/overview` shape was not in api.md; defined as `StaffOverviewResponse` in contracts.ts.
- Extra statuses: 413 (body over 16 KB) and 415 (not JSON); 500 with a reference id for unexpected errors.
- Token numbers count up per department and never repeat while the server runs (api.md said "per department
  per day"; per-day numbering let a booking for tomorrow reuse today's `E-1`, and its token page then showed
  today's slot: the 🔴 slot-date bug). The 300/day cap still counts per department per day.
- `GET /api/staff/overview` without a session answers 200 `{ signedIn: false }` (no data) so the signed-out
  staff page logs no console error; every staff action still answers 401.
- "People before you" counts the patient being served plus everyone waiting ahead.
- Spec assumption 5 (docs/spec.md) lists assumed rate limits (agent 10/min etc.). The real values are
  in app/README.md: agent 8/min, book 10/min, cancel 10/min, staff login 5/min, staff actions 120/min,
  reads 300/min, per IP. **Lead: please update spec.md line 25 / AC-19 to match (I don't own it).**

## Security checklist (docs/security-checklist.md)
| # | Status |
|---|---|
| 1 XSS | No HTML from user data on the server; JSON only. CSP set in next.config.ts. |
| 2 CSRF | Staff cookie SameSite=Strict; every POST requires `application/json` (cross-site forms can't send it without a preflight, which we never allow). |
| 3 SQL injection | N/A: no database (in-memory store). |
| 4 NoSQL injection | zod parses every body into plain strings/booleans before use. |
| 5 File uploads | N/A: none. |
| 6 Path traversal | N/A: no file access from input. |
| 7 SSRF | Server only calls Gemini through the SDK; no user-supplied URLs. |
| 8 Input validation | zod on every route and on every Gemini tool argument; length limits; 16 KB body cap. |
| 9 CORS | No CORS headers anywhere. |
| 10 IDOR | Token view has no personal data; cancel needs the matching phone, same 404 for wrong phone and unknown code. |
| 11 Mass assignment | zod objects pick only known fields; status/priority/source set by the server only. |
| 12 Password resets | N/A: no accounts. |
| 13 Enumeration | Cancel answers the same for unknown code and wrong phone. Token codes are sequential by design (a queue number); the view has no name or phone. |
| 14 Sessions | Random 256-bit session id, httpOnly, SameSite=Strict, Secure over https, 8 h expiry, deleted on logout. |
| 15 JWTs | N/A: none. |
| 16 Rate limits | Per-IP token bucket (in memory, one instance). Gemini: max 3 in flight + 6 queued, then 429. |
| 17 Payments | N/A. |
| 18 Open redirects | N/A: the API never redirects. |
| 19 Webhooks | N/A. |

- Rate-limit key off Vercel: an anonymous device-id cookie `qm_device` (httpOnly, SameSite=Lax, 1 year, set by
  `src/proxy.ts`), so judges on their own phones each get their own count on a laptop server. **Lead: spec.md
  "Legal" says no cookies besides the staff session; this one is strictly functional (rate limiting, no
  tracking), so still no banner, but the privacy note should mention it.**

## Known limits (fine for the demo, say so for a real launch)
- In-memory store and rate limits: one server instance; restart wipes data and staff sessions.
- `x-forwarded-for` is trusted for the client IP; correct behind Vercel or a proxy that overwrites it.
- CSP keeps `'unsafe-inline'` for scripts (Next.js inline scripts); a nonce-based CSP is a Phase 2 hardening.
