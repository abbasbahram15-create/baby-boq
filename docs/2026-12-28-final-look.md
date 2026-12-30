# The last fresh look at the joined state 2522e30 (28 December 2026), and what is still to repair

Two fresh readers looked at the difference bfa4491..2522e30. Their checker was stopped by the owner's pause before he had given a verdict, so points 2 to 6 are the readers' own proofs, not yet refuted or confirmed by a second person. Scripts of the trials: `docs/tools/final-look/page/` (reader of the page), `docs/tools/final-look/server/` (reader of programs and server).

## Must be repaired before rules number 7 go to the real project

1. **Deletions of one account block each other (deadlock).** `supabase/migrations/20261228000007_boq_limits.sql`, lines 25 (`trim_gone`) and 36 (`trim_projects`): `perform 1 from public.companies where id = p_company for update` does not go together with the lock that the insert into `history` already holds on the company. The reader met it with two devices at the same moment. **It is not rare:** one single page meets it when one Undo takes many lines back at once. `P6=18 node tests_2a/p6_offline.js` stops at "the usual materials of a room, Undo" (19 lines), 3 runs of 3; the database log of one run holds 52 times "deadlock detected"; the page shows "Server resting, 14 waiting" for longer than 40 seconds.
   - Repair: in both lines `for no key update` instead of `for update` (tried by the reader: `docs/tools/final-look/server/m7fix.sql`; two sign-ins 0 deadlocks, 8 senders at once 0 deadlocks, 22,479 calls, slowest 43 ms).
   - Test first: in `srv/tf_full.js` two sign-ins of one account call `docs_delete` 40 times with `Promise.all`, and one sign-in deletes 20 lines side by side; `pg_stat_database.deadlocks` must not rise. Then P6=18 three times, the whole p6_offline, `srv/run.sh all`.
   - The finger print of the functions changes (93 functions, `print_here.js` gives the new sum). **Rules number 7 are NOT on the real project yet, so nothing has to be undone there.**

## Page

2. **A consumption rate typed just before closing brings a wrong "Not saved" at the next start; a second one that waited is really lost.** `boq/features31.js`: `keptMore`/`keptBack` of the BOQ editions are empty, so the note does not know that he stood on "Consumption rates" (`rateView`), and the box is not found. Repair only for the online edition (the edition "boq" must stay byte for byte the same): `keptMore=()=>({rateView})`, `keptBack=s=>{ rateView=s.rateView||"prices"; }`. Test in `r3_ended.js`: the box `#main [data-chg=cons]` ended by force; general form: walk every `data-chg` box that `keptNote` takes, note it, open again, demand that it is found.
3. **Project finished on another device meanwhile: "Not saved, please enter it again" about a number that is saved.** `boq/features31.js` `keptRun`: compare first, then speak: `if(el&&o.place===place&&keptSame(keptVal(el),o.v)){ done(); return; }` before `if(!fn)`. Test: value saved, project finished by `project_set`, opened again: no window, no note left.
4. **510 typed (centimetres) on the phone, app put aside without an answer to "Check the sizes", app ended by the phone: gone without a word.** `boq/web_size.js` `SZ.leave` (`doubt(b)`): it was meant this way, but every other number is promised. Repair: write the note here too, marked as doubtful, and ask the same question at the next start (or at least the window "Not saved ... 510"). Test in `r3_ended.js`.

## New versions

5. **`boq/web_version.txt` raised to the number that was given out: `files.sh ... next` makes a version that the owner's page refuses** ("older than the newest one, or the same"), because the way back has taken the number after it. Repair: `files.sh` prints at its end which first line `web_version.txt` needs now (number of the way back, for example `3|1.0.1|1`), the same rule in its head; test in `test_release.py`: two versions one after the other by that rule, the first number of the second is higher than the last of the first.

## Small, own

6. Look at the texts "the one you have now" / "the one you were given" in `boq/web_late.js`: are they shown to people? Then they need Arabic, Kurdish and Turkish.

## What held (tried hard by the readers)

Old value over a newer one, offline and online, room deleted meanwhile, totals after closing for seven kinds of boxes, money by own calculation (1,279.10 in bill, stored pair and tender), percent changes of small prices, templates in another currency, emptied boxes also with Arabic digits, windows with typed text at closing, "Bring back" of something not kept any more, form of the sign-up while news come; nothing half deleted or half brought back under 8 senders, 60 MB and 60,000 deleted lines within 50 ms, rules laid over while people save, all new functions closed to everybody, 60,000 signatures, foreign, cut and damaged version files, real files.sh with throwaway keys.

Not looked at by them: the real Windows program (its own tests are green, see the state note), the Android unit tests (green), the owner's page by buttons (p9, p9b, r3_version are green), bringing back a copy of all accounts with rules number 7 in place.
