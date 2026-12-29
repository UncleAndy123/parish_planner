# Parish Planner

Rotates guest speakers around a region of churches. The people who use it are volunteers, not technical staff, often on locked-down or filtered networks.

## Layout

- `index.html` is the whole app: markup, styles, scheduler, UI. It runs from a double-click with no build and no server.
- `main.go` is the Windows exe. It embeds the page, writes it to `%LocalAppData%\ParishPlanner`, and opens it as an Edge app window, or in the default browser if Edge is missing. All behaviour stays in `index.html`, so the exe and the html never differ.
- `build.sh` stamps the version and writes both release files to `dist/`. `go build` fails until it has run once, because the exe embeds the stamped page.

## Data

One JSON object, `S`, saved to `localStorage` after each change. Backups are the same object.

- `visits: [{d, c, s, lock}]` holds past and planned visits **in one list**. A visit before `rules.start` is history; from there on it is schedule. Moving `start` forward is all it takes to archive a year.
- `churches: [{id, name, nth, every, off}]`: `nth` is the Sunday (`1`-`4`, `L`, `13`, `24`, `all`), `every` the interval in months, `off` which months of the cycle (`monthNumber % every`). Every interval must divide 12, or `off` stops meaning fixed calendar months.
- `speakers: [{id, name, home, skip, away, out, max, share}]`: `share` weights how many visits he gets (1 is normal), `max` is a hard yearly cap, `out` holds personal events (`{d, c, note, w}`). They block dates but never count as visits.
- The sample data is listed in `DEMO`. An entry counts as sample while its id and name both match, so renaming one makes it the user's own and **Clear sample data** keeps it. Changing `DEMO` turns old samples in saved data into "real" entries.
- Removed speakers and churches stay in the list with `gone: true`, because history refers to them by id. Read the live lists through `S_()` and `C_()`.

Dates are `YYYY-MM-DD` strings, compared as text. Take "today" from local time; `toISOString()` gives tomorrow's date in the evening in the Americas.

## Scheduling

1. `slots()` lists every date each church is due. `openSlots()` removes those already covered. A one-a-month church is covered by any visit in that month; a church with several is matched by exact date.
2. `why()` is the only definition of the rules. It returns the reason a speaker can't go, or `''`. The generator, the red marks and the picker all call it, so **a new rule goes in `why()` and nowhere else**.
3. `build()` works month by month. `match()` (the Hungarian algorithm) finds the cheapest pairing of speakers to that month's open slots. Cost puts visits so far divided by `share` first, then the longest time since that church, then the longest rest, plus a little randomness.
4. It does 40 random runs and keeps the best, with unfilled slots as the heaviest penalty.

Picking the best speaker one slot at a time strands later slots, so it matches a month at once. The full problem is NP-hard in theory, but about 27 speakers and 7 churches solve in under half a second, so a solver library isn't worth its weight.

**Generate** redoes every unlocked visit in the plan from today on. **Fix open and red spots** removes only unlocked rule-breakers, then fills gaps. Anything picked by hand is locked. Past dates are never rewritten.

## Lessons

Each of these came from a real request or failure.

- **Self-contained.** The page once waited on Google Fonts, and a stalled font request left it completely blank. A filtering proxy can cause exactly that. Everything ships inside the file, and the tests fail on any network request.
- **Per church, not global.** Sunday and frequency began as global settings, and both turned out to differ by church. Assume the next setting will too, and ask.
- **Preferences are costs, limits are rules.** "Send him more" changes the cost in `build()`; "never send him" is a rule in `why()`. A preference never overrides a rule.
- **Leave it open.** An empty spot beats a silently broken rule. A person may override a rule by hand; the app then marks it red and says why.
- **Months for gaps, days for rest.** The first Sunday in January 2028 is under a year after the one in 2027, so a 12-month gap measured in days wrongly rejects it. Church return gaps use month numbers. Rest and event windows use days and look both ways.
- **Small changes stay small.** People have already been told their dates. Changing one thing must leave every unrelated visit alone.
- **Cache date formatting.** `toLocaleDateString` inside `why()` made generating ten times slower. `show()` caches it.

## Keeping users' data safe

There is no server copy. Losing local data means losing the schedule.

- These locate existing data and must stay as they are: the storage key `speaker-schedule-1`, and in `main.go` the `ParishPlanner` folder and its `profile` subfolder.
- When the data shape changes, upgrade old data in `fix()` and extend the "older versions" test. `good()` rejects what can't be loaded, so tighten it only for data no release ever saved.
- Names are user input. Pass them through `esc()` before they reach `innerHTML`.

## Changing things

- Keep it small: plain JavaScript, Go's standard library, no runtime dependencies. Reuse what's here before adding to it.
- Write on-screen text in plain words, for someone who has never seen a scheduler.
- Sample names are invented. This repository is public, so real speakers, churches and backups stay out of it, including in tests and issues.
- Ask the owner before creating a branch, and name it after the change.
- Run `npm test` before pushing. Set `CHROMIUM` to a browser's path if Playwright's own can't be downloaded. Behaviour changes need a test, and rules need one on each side of their boundary.
- Update `README.md` when what the user sees changes.

## Releasing

On GitHub, open Actions, choose Build, click **Run workflow** on `main`, and enter a version like `v1.2.0`.

`.github/workflows/build.yml` tests the page, builds both files, checks on real Windows that the exe opens and keeps its data after closing, then creates the tag and publishes both files together. The release is done when both files are attached to it. Use plain `vMAJOR.MINOR.PATCH`, since Windows version details accept only numbers. If a release is bad, publish a higher version rather than replacing it. Agent sessions may be blocked from pushing tags or starting workflows; ask the owner to click the button.
