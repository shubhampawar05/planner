# Progress

| Phase | Status |
|---|---|
| 1 Foundation | Done |
| 2 Core pages | Done |
| 3 Fun parts | Done |
| 4 Remaining pages | Done |
| 5 Premium layer | Done |
| 6 Sync | Done |
| 7 QA | Done in Chrome; see limitations in `COVERAGE.md` |
| 8 Delivery | Done |

## Problems found and fixed in QA

- Frosted glass was not blurring: the CSS minifier dropped the rule.
- The security policy blocked small inlined fonts; fonts are now separate files.
- The header bar ran off the screen on 340 px phones.
- Header pills covered the climber on phones and tablets.
- The heading overlapped the summit, and the habits panel hid the meadow, on laptops.
- The vision board toolbar covered the note's text.

## Improved after review

- Today shows today's plans and dated content.
- Habits are archived, not deleted, so history is kept.
- Every device asks the browser to keep its data, not only the one that did the setup.
- The monthly habit figure ignores days before a habit was added or after it was archived. Habits made before this change have no start date and count for the whole month.
- A new version asks before it reloads the page.
- The header is shorter on phones, so habits are on the first screen.
- To-dos can be set for later days and can repeat.
- Habits can be done a number of times a week, or on chosen weekdays, instead of daily.
- Health has a day picker, so past days can be corrected.
- Goals can follow the savings jar, workouts or a habit.
- Search across everything typed (Ctrl or ⌘ and K).
- Reminders for plans and habits while the planner is open, and a monthly suggestion to back up.
- The server compresses text files: the main script went from 460 KB to 134 KB.
- Checks run on GitHub for pull requests and `main`.
- Reaching the summit, and goals that count by themselves, are celebrated like finished to-dos.
- Clearing sleep or steps offers Undo.
- If the server loses the synced copy, any paired device can put it back with the same code.
- Errors when entering a pairing code show in the form, not blurred behind the dialog.
- Plans can be opened from a day's pop-up.
- Amounts stay on one line on phones, and month titles fit the month shown.
- Before 1 January, Year in dots says when the dots start.
- Tapping on a phone no longer flashes a blue box over the button or card.

## Pending

- Reminders on a closed phone: needs the server online first.
- Try it on a real iPhone and Android phone, and in Safari and Firefox.
- Build the Docker image.
- Put the server online: steps in `HOSTING.md`, not yet run.
