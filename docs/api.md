# QueueMitra API contract (frontend-dev and backend-dev build against this at the same time)

Next.js App Router, TypeScript. All routes under `src/app/api/`. All input parsed with zod on the
server; errors return `{ "error": "<user-safe message>" }` with 400 / 401 / 404 / 409 / 429 / 503.
Shared types live in `src/lib/contracts.ts` (backend-dev writes it FIRST, from this file).

## Data (in-memory store `src/server/store.ts`, seeded on first use; one Node process)
- Department `{ id: "ENT", name: "ENT", prefix: "E", doctor: "Dr. Sample Rao", room: "OPD 2",
  hours: "9:00–14:00", avgMinutes: 6, paused: false }`. Seed 5: General OPD (G), ENT (E),
  Orthopaedics (O), Paediatrics (P), Eye (Y).
- Slot: 15-minute slots inside hours, today + next 6 days, capacity 4 per slot.
- Token `{ code: "E-12", dept, name, phone (last 4 shown only), forName?, slotStart, status:
  "waiting"|"serving"|"done"|"skipped"|"cancelled", priority: boolean, source: "agent"|"form"|"walkin",
  createdAt }`. Numbers count per department per day.

## Public routes
| Method + path | Input | Output |
|---|---|---|
| GET `/api/hospital` | — | `{ name, address, visitingHours, documents[], departments: Department[] }` |
| GET `/api/slots?dept=ENT&date=YYYY-MM-DD` | dept, date | `{ slots: [{ start: ISO, left: number }] }` |
| POST `/api/book` | `{ name (2–60), phone (10 digits, Indian), dept, slotStart, forName? }` | `{ token: TokenView }` |
| GET `/api/token/[code]` | — | `{ token: TokenView }` |
| POST `/api/token/[code]/cancel` | `{ phone }` (must match) | `{ ok: true }` |
| GET `/api/queue?dept=ENT` | — | `{ dept, nowServing: code|null, next: code[], waiting: number, paused, updatedAt }` |
| POST `/api/agent` | `{ messages: [{ role: "user"|"model", text (≤ 500) }] (≤ 20) }` | `{ reply, actions: [{ tool, args, ok, summary }], token?: TokenView, emergency?: true }` |

`TokenView = { code, deptName, room, doctor, status, position, estWaitMin, paused, slotStart, nearTurn }`
(`position` = patients ahead; `estWaitMin = position × dept.avgMinutes`; `nearTurn = position ≤ 3`).

## Staff routes (cookie session after PIN; PIN from env `STAFF_PIN`, default "4321" for the demo)
| POST `/api/staff/login` `{ pin }` → sets httpOnly cookie | POST `/api/staff/logout` |
| POST `/api/staff/next` `{ dept }` → marks current done, serves next (priority first) |
| POST `/api/staff/skip` `{ code }` | POST `/api/staff/done` `{ code }` |
| POST `/api/staff/walkin` `{ name, dept, priority? }` → `{ token }` |
| POST `/api/staff/priority` `{ code }` | POST `/api/staff/pause` `{ dept, paused }` |
| GET `/api/staff/overview` → every department's queue with names |

## Agent (`/api/agent`, backend-dev)
- `@google/genai`, model from env `GEMINI_MODEL` (default: the current free **Flash-Lite** id from
  ai.google.dev/gemini-api/docs/models), function calling with 5 tools:
  `get_hospital_info()`, `check_slots(dept, date)`, `book_appointment(name, phone, dept, slotStart, forName?)`,
  `get_queue_status(code)`, `cancel_booking(code, phone)`.
- System instruction: reply in the user's language (Bengali/Hindi/English); hospital and queue only;
  NEVER medical advice ("please ask the doctor at your visit"); emergency words (accident, bleeding,
  unconscious, chest pain, breathing, etc.) → reply "Emergency: go to Casualty now or call 112",
  set `emergency: true`, no booking; ask for missing details one at a time; confirm before booking.
- Every tool argument re-validated with zod before running; max 4 tool rounds per request; patients
  can't reach staff actions; 15 s timeout; on missing key / error / quota → 503 with a friendly reply.
