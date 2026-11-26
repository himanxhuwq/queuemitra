# Seed logins (dev only, fake)

- Staff screen `/staff`: PIN `4321` (or the value of `STAFF_PIN`). No other accounts exist; patients don't log in.
- Seeded on every start: 5 tokens per department for today, e.g. `E-1` (being served) to `E-5` (waiting),
  names "Sample Patient 1…25", phones `9000` + 6 random digits (random so nobody can cancel the sample queue
  from the public repo). To test the duplicate-phone 409, book the same phone twice in one department and day.
