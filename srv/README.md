# The whole server on this computer

PostgreSQL 16, the real sign-in service of Supabase, the real PostgREST and the rules of `supabase/migrations`, behind one address that answers like Supabase. It starts in 1 to 2 seconds, uses ports from 20000 to 39999 and leaves nothing behind, also when the test is killed. It never touches the live project: a start that names its address stops.

```js
const st = await require("./srv/stack.js").start({https:false});
const a = await st.person("Azad");                          // signed up and approved
await st.as(a).rpc("doc_save", {p_company:a.home, p_person:a.id, p_path:"p/V1", p_op:"set", p_data:{name:"Villa"}});
st.door.down = true;                                        // the line is gone while the page runs
await st.sql("select data from public.documents where company=$1", [a.home]);   // the database itself, with all rights
await st.stop();
```

Build the page with `st.url` and `st.key` as address and publishable key. Before opening it: `require("./srv/stack.js").safe(file)` stops when the live address is in it. It also takes a folder (every file in it is read), a text or an address; a path where nothing is stops too. Packed files (.exe, .apk, .gz, .bin) hide what is in them: check the page and the folder before packing.

**start(options)**

| option | |
|---|---|
| `https:true` | a certificate of its own; then `st.map` holds it |
| `port`, `host`, `bind` | a fixed port (8443), a name (`baby.test`), the network card (`127.0.0.1`) |
| `ttl` | seconds a sign-in pass lasts (3600), to test the renewal |
| `migrations` | a list of files instead of 1, 2, 3 and 5 |
| `show:true` | what the three programs print |

**st**

| name | |
|---|---|
| `url`, `key` | for the page and the programs. `inner` = the same door over plain http, for the test itself |
| `person(name, {approved:true, owner:false, word:false, phone, email, password})` | signs up and gives `{id, email, password, home, token}`. `approved:false` = he waits, `word:true` = he comes in with the word, `owner:true` = the owner |
| `code(p)` | the second lock: makes the authenticator the first time (`p.secret`), gives this sign-in the code, answers the six digits. For the form of the page: `st.digits(p.secret)` |
| `again(p, password)` | the same person on another device. `renew(p)` = a new pass |
| `as(p)` | the library of the page with the sign-in of `p`: `.rpc`, `.from`, `.storage`. `as(null)` = nobody |
| `sql(text, args)` | rows, with all rights. `storageDir` = the files; `door.fileOf("app", name)` = one of them |
| `map` | `ca` (file), `cert`, `spki`, `port`, `electron` (arguments for the Windows program), `phone` (address for the emulator: 10.0.2.2) |
| `stop()` | ends everything |

**st.door: switches, at any moment**

| switch | |
|---|---|
| `down` | `true` = no line; `"/rest/"` = no line for addresses that hold this text; `false` |
| `slow` | `300` = every answer 300 ms later; `{on:"doc_save", ms:5000}` |
| `answer` | `{status:503, body:{…}, on:"/rest/", write:true, times:1}`: this answer instead of the real one (402, 405, 503, 540). `write` = only for changes, `times` = how often; `null` = off |
| `lost` | `{on:"doc_save", times:1}` = the request is done, but its answer never arrives, so the page sends it again; `true` or `"/rest/"` = every one; `null` = off |
| `readonly` | `true` = the real database refuses to write (405, 25006), as Supabase does when it is full; `await st.door.ready` after setting it |
| `skew` | the server's clock is this many ms ahead of this computer |
| `log` | what was asked: `"POST /rest/v1/rpc/doc_save"`. Empty it with `log.length = 0` |

From a shell: `node srv/stack.js --https --port 8443` prints address, key and an owner, and runs until Ctrl+C.

**For the page: what the answers do not say by themselves**

- The same change is sent again when its answer was lost: with the same `p_change` (the number of the change on this device, e.g. `<device>-<number>`) it is known for sure. Without it the server goes by content and moment (`p_at` within one second), so keep `p_at` as it was the first time. The answer is `{rev, now}`; what stands there may be newer than what was sent.
- A step (`p_step`) deletes each record once. Every deletion needs a step of its own, also when the same room is deleted a second time.
- `p_live:true` counts for two minutes from `p_at` on. A phone that slept in between, or an answer he pressed without internet ("Use this one", "Delete it anyway"), is judged by its moment: send the time he pressed it, not the time he typed the value.
- `was` in the answer of `doc_save` = the number the record had before this save (0 = there was none). Is it another one than the page knows, somebody else has saved in between.
- `docs_delete` takes along what stands in the room, in the apartment or on the floor, also lines the page has not seen yet; the answer counts them. A record saved afterwards for a place that was deleted: 404 `NOT_FOUND: its place was deleted`. The same word from `bin_back`: the floor of this room was deleted after it and has to come back first.
- `docs_delete` typed without internet: send `p_at` and `p_live:false`. 409 `later` = one of the records was changed later elsewhere, nothing was deleted, `details` holds up to 20 of the paths as JSON; "Delete it anyway" = `p_live:true`. `doc_save` with `delete` answers `{no:"later", fields:[], data}`.
- `p_form` goes along with `docs_delete`, `bin_back` and `project_set` too, otherwise they answer 426 as soon as `oldest_form` is raised.
- `project_set(…,'back')` answers `finished` when 10 projects run. `bin_back` of a whole project answers a number only: read `projects.state` afterwards and say "You have 10 running projects. This one is back as finished."
- `bin_back`: 404 `NOT_FOUND: not all of it is there any more` = nothing came back, the line stays.
- Sign-up with 200 people waiting: 500 with the message `too many accounts are waiting`. That is not "no line".
- 409 `currencies` from `bin_back`: the project counts in other currencies than when this was deleted, so its amounts would be wrong. Nothing comes back; `details` = `{was, now}` as JSON, `now:null` = they are being changed at this moment. A whole project and a deletion without a priced line (a room alone) are never refused.
- `admin_state().accounts[].space` = the bytes this account may use, beside `bytes` = what it uses. `admin_copy_opened(p_at)` writes into the log that the owner has opened the copy of that moment: names of projects stand in it.
- Own things (prices, templates, letterhead) brought back from a copy: what stood there before gets a line without a project in the bin, its step begins with `back-`. `bin_back` of such a line exchanges: today's things get a line of their own, so it can go round as often as he likes.
- `admin_back_account`: somebody who works again keeps his company of today. Bring his old projects into `accounts[].company` of `admin_state`, not into the company of the copy. Somebody whose address was put right after the copy was made keeps the address of today.
- `admin_back_project` of own things sent again with the same `p_step` (the answer was lost) changes nothing and answers the same. A project sent again with its rows becomes a second project: when no answer came, look into `projects` first. Without its rows: 400 `no records were sent` = it was done before.

**Tests:** `srv/run.sh all` ends with `N checks, 0 failures` (about 2 minutes); `srv/run.sh t6` runs one, `V=1` shows every line, `MIG=file.sql` tries other rules. `srv/tools.sh` finds the programs in `$BOQ_TOOLS`, `~/.cache/boq-tools` or beside the work copy, and fetches PostgREST and pg when they are missing.

Made after the real ones, not real: the door and the file store (`door.js`). Not here: e-mail, Realtime, Edge Functions, the limits of the free plan.
