# Brief: QueueMitra (hackathon build, MLH Hack Day, judged on the live demo + "Best Use of Gemini API")

**Problem (#5 Hospital Queue Management):** overcrowded registration areas and long waits. Build a
digital queue system: patients book appointments, get digital tokens, see live queue status and an
estimated wait; staff manage the queue. **Hospital management only: no medical advice, ever.**

**Wow factor:** a Gemini agent ("QueueMitra") floating on the home screen. Patients chat or speak in
Bengali, Hindi or English; it answers hospital questions, checks slots, books, gives the token and
the wait, using **Gemini function calling**. An **Agent activity panel** shows every tool call live
(e.g. `check_slots(ENT, 2026-11-27)` → `book_appointment(...)` → `E-12`) so judges SEE Gemini acting.

**TIME IS CRITICAL:** working MVP first (book → token → live queue → staff Call next), then extras.
Anything unfinished is cut, never half-shown.

## Must have (in this order)
1. Patient: home with the floating agent (chat) + a plain booking form as backup.
2. Token card page: token number, department, position, estimated wait, live refresh.
3. Live queue board per department: now serving, next, waiting count.
4. Staff screen (PIN-protected): Call next, Skip (no-show), Done, Add walk-in, Priority, Pause doctor.
5. Agent tools: hospital info, check slots, book, queue status, cancel. Activity panel.
6. Emergency: a fixed "Emergency? Go to Casualty / call 112" button; the agent redirects any
   emergency words to it and never gives advice.

## Then, if time allows
Mic button (Chrome speech recognition: bn-IN, hi-IN, en-IN) + spoken replies; "Leave home at …"
timer (wait minus travel minutes the patient enters); "Your turn is near" alert at 3 ahead; offline
banner with "assistant offline, use the form/reception".

## Rules
- Seed data is obviously fake ("Sample City Hospital", "Dr. Sample …"); no real names.
- Desktop + phone browsers both fine; nothing breaks at 375 px.
- Design: calm and clinical. White and ink with ONE accent, teal #0F766E (5.4:1 on white), a type
  scale (16 px × 1.25), an 8 px spacing grid, a huge readable token number, visible focus, AA contrast.
- README must show where Gemini is called AND declare AI tools used (Claude Code + Forge agents),
  as MLH requires. The repo will be public.
- The Gemini API key is only ever read from `GEMINI_API_KEY` in `.env.local`; Himanshu adds it.
  Without it, the agent replies "Assistant offline, please use the booking form" and nothing breaks.
