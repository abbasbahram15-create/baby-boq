# What stands on the real project "baby-boq" since 27 December 2026, 23:45 UTC

- The rules of the test time (`supabase/migrations/20261226000005_boq_test_time.sql`, without its comments: `node srv/live/strip.js in.sql out.sql`) were sent in five parts at the borders of statements, as migrations `boq_test_time_1` to `boq_test_time_5`. The project held 0 accounts, 0 records, 0 files before.
- `srv/live/print.sql` gives the same finger print there and here (PostgreSQL 17): tables 23 `9eb2495c…`, indexes 25 `46da9c6e…`, policies 13 `400f27ae…`, constraints 50 `73b8225a…`, functions 86 `41bb9ddb…`, triggers 1 `758c21b4…`, open to all 0.
- `srv/live/rights.sql` gives the same answer as here, word for word, and undid itself.
- `srv/live/http.js … --live`: 68 of 68. One record is saved in about 150 ms, my_state answers in 230 ms, a file of 2.5 MB goes up in 1.2 s.
- `srv/live/clean.sql`, then `count.sql`: 0 accounts, 0 sign-ins, 0 records, 0 files; settings and word as new.
- Supabase's own checks: no error. One warning (`private.day_of` has no fixed search path: it calls only built-in functions and nobody may call it) and notes (history and reports have no read policy: wanted, nobody reads them).
- Two switches in the dashboard were not set yet: "Confirm email" OFF, "Require current password when changing password" ON. When they are set, `http.js` tries five more things (signing up as the page does, a new password with the old one).
- A later change of the rules is a new small migration. As soon as real people are there, nothing of `srv/live` that makes or removes accounts may run: `person.sql` and `clean.sql` stop by themselves when anybody else is there.

## 28 December 2026: one line more

- `20261228000006_boq_day_of.sql` (the one function without a fixed search path) was applied as migration `boq_day_of`. Supabase's own checks now show no warning, only the two wanted notes (history and reports have no read policy).
- Finger print there = here: functions 86 `ee829439…`, all other sums as on 27 December. Here it is made with `node srv/live/print_here.js <work copy> <rules without comments>`: the rules went there without their comments (`strip.js`), so the comparison here must use the same text (with the comments the sum over the functions is another one).
