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
- The vision board downloads as a PDF to print (A4, or an A3 poster) with the year, title and name, or as a picture: a phone wallpaper, a square post or the board only. Phones can also share it.
- "Make a collage" mixes the photos and notes into an overlapping collage that covers the board. Each tap gives a new mix, with Undo.
- The vision board has stickers (16 drawn ones in any of 8 colours, 24 emoji) and words, ready-made or your own, in three styles. New ones go where there is room, and a collage puts them in gaps and on edges.
- Setup offers "Just make a vision board", which needs only a name. The rest of the planner can be set up later from the board.
- Resizing something on the vision board right after moving it no longer puts it back in its old place.

## Pending

- Reminders on a closed phone: needs the server online first.
- Try it on a real iPhone and Android phone, and in Safari and Firefox.
- Build the Docker image.
- Put the server online: steps in `HOSTING.md`, not yet run.
