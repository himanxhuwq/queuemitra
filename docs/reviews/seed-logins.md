# Seed logins (dev only, fake)

- Staff screen `/staff`: PIN `4321` (or the value of `STAFF_PIN`). No other accounts exist; patients don't log in.
- Seeded on every start: 5 tokens per department for today, e.g. `E-1` (being served) to `E-5` (waiting),
  names "Sample Patient 1…25", phones `9000000001…9000000025`. Booking with phone `9000000007` in ENT today
  returns 409 (already has a token).
