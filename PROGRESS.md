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

## Pending

- Try it on a real iPhone and Android phone, and in Safari and Firefox.
- Build the Docker image.
- Put the server online: steps in `HOSTING.md`, not yet run.
