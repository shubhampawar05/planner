# Requirements

Extracted from `Planner.pdf` (5 pages), the primary source of truth. Screenshots count as requirements and are marked "(screenshot)".
Task numbers refer to `IMPLEMENTATION_PLAN.md`. Verified status lives in `COVERAGE.md`.

## A. Explicit requirements (Steps 1–3)

| ID | Requirement | PDF | Task |
|---|---|---|---|
| A1 | Setup asks, one question at a time: name, word for 2027, 3 biggest goals, 4 daily habits, 2 favourite colours | p2 | 1.5 |
| A2 | Side menu | p2 | 1.4 |
| A3 | Today: greeting with name and today's date | p2 | 2.1 |
| A4 | Today: to-do list; add, tick, delete | p2 | 2.2 |
| A5 | Today: habits as tick boxes | p2 | 2.3 |
| A6 | Today: mood picker with 5 moods | p2 | 2.4 |
| A7 | Today: short journal box | p2 | 2.4 |
| A8 | Goals: cards, each with a progress bar and plus and minus buttons | p2 | 2.5 |
| A9 | Goals: one big number for total progress | p2 | 2.5 |
| A10 | Calendar: month view; tap a day to add a plan | p2 | 2.6 |
| A11 | Calendar: tap a plan to change or remove it | p2 | 2.6 |
| A12 | Year: one small dot for every day of 2027, in the colour of that day's mood | p2 | 2.7 |
| A13 | Everything typed can be edited and deleted | p2 | all pages |
| A14 | Everything is saved and still there on return | p2 | 1.2 |
| A15 | Works on a phone; every page one column on small screens; no overlaps | p2, p3 | 1.1, 7.3 |
| A16 | The 2 colours in a soft gradient background | p2, p3 | 1.1 |
| A17 | Rounded cards | p2 | 1.1 |
| A18 | No sample data; only the user's answers | p2 | 1.5 |
| A19 | Frosted glass cards: see-through white, thin light border, soft shadow | p3 | 1.1 |
| A20 | Headings in Fraunces, text in Manrope, big numbers in Doto | p3 | 1.1 |
| A21 | Cards fade in when switching pages | p3 | 1.4 |
| A22 | Ticks bounce a little | p3 | 1.3 |
| A23 | Confetti when all of the day's to-dos are finished | p3 | 2.2 |
| A24 | Water tracker on Today: a glass tapped to fill, 8 taps a day, empties at midnight | p3 | 3.1 |
| A25 | Money page: savings jar that fills towards a goal that can be set and changed | p3 | 3.2 |
| A26 | Vision board: upload photos and drag them anywhere | p3 | 3.3 |

## B. Premium requirements (Step 4, page 5, screenshots)

| ID | Requirement | PDF | Task |
|---|---|---|---|
| B1 | 10 pages: Today, Calendar, Health, Goals, Finances, Content, Vision board, Year in dots, Monthly reset, Settings | p5 | 2–4 |
| B2 | A mountain you climb; every habit tick takes you higher | p1, p4 | 5.2 |
| B3 | Your own face on the mountain, or the drawn climber | p5 | 5.3 |
| B4 | A jar that fills with coins | p4 | 3.2 |
| B5 | Sounds | p4 | 5.5 |
| B6 | Something that moves on every page | p4 | 5.1 |
| B7 | 5 scenes that follow the time of day | p5 | 5.1 |
| B8 | 7 colour themes | p5 | 5.4 |
| B9 | Edit and move every block | p5 | 5.6 |
| B10 | Works on both phone and laptop when sync is on | p5 | 6 |
| B11 | Day streak, points and level (screenshot) | p1 | 5.7 |
| B12 | Greeting follows the time of day; date, clock and word for the year (screenshot) | p1, p4 | 2.1 |
| B13 | Header bar: habit ring and count, 4 time-of-day buttons, Scene picker (screenshot) | p1 | 5.1 |
| B14 | Habit cards: emoji, colour, streak, last 7 days, All/To do/Done filter, Edit (screenshot) | p1 | 2.3 |
| B15 | Health: water glass with count and Undo (screenshot) | p5 | 4.1 |
| B16 | Health: draggable sleep dial, 4–12 h, with goal (screenshot) | p5 | 4.1 |
| B17 | Health: this week's sleep and water chart (screenshot) | p5 | 4.1 |
| B18 | Health: steps ring, +1,000, Reset, tappable shoes (screenshot) | p5 | 4.1 |
| B19 | Health: workouts by type and length, weekly goal, big "2/3 workouts" (screenshot) | p5 | 4.1 |
| B20 | Health: breakfast, lunch, dinner, snack and groceries (screenshot) | p5 | 4.1 |

## C. Named but not described: our definition

| ID | Definition | Task |
|---|---|---|
| C1 | **Finances**: savings jar, income and expenses, monthly totals, spending by category | 3.2 |
| C2 | **Content**: ideas move through Idea → Draft → Scheduled → Posted; dated items show on the Calendar | 4.2 |
| C3 | **Monthly reset**: a summary of the month from real entries, a short written review, a focus for next month | 4.3 |
| C4 | **Settings**: profile, face, colours, scene, sound, motion, sync, backup, erase | 4.4 |

## Conflicts resolved

| Conflict | Decision |
|---|---|
| "One interactive artifact" vs. source code and deployment | Standalone web app |
| Money (p3) vs. Finances (p5); Year vs. Year in dots | One page each, using the page-5 name |
| Water on Today (p3) vs. Health (p5) | Both show the same record |
| 4 habits (p2) vs. 8 habits (p1) | Setup asks for 4; more can be added |
| 2 favourite colours vs. 7 themes | "My colours" is the default, the 7 are alternatives |
| 5 scenes vs. 4 time-of-day buttons | 5 landscapes, each in sunrise, day, sunset and night |

## Edge cases

- **Before 1 January 2027**: the planner works; the dots start on 1 January.
- **Midnight with the app open**: the date rolls over, water empties, habits reset.
- **To-dos for later days** wait under "Later and repeating" and appear on their day.
- **Repeating to-dos** (daily, Monday to Friday, weekly, monthly) come round again; a missed one does not carry over. Monthly on the 31st means the last day of shorter months. Stopping one keeps its ticked days.
- **Habits a few times a week** count streaks in weeks, and leave the day's total on days off.
- **Habits on chosen weekdays** are only asked for on those days; the others never break the streak, and an extra tick counts.
- **Unfinished to-dos** stay listed under "From earlier days" until moved, ticked or deleted.
- **Past days** can be corrected from Year in dots, and their water, sleep, steps, workouts and meals from Health.
- **Untick / delete**: points are derived from records, so they go down again. Deletes offer Undo.
- **Dropping a habit**: it is archived, which keeps its streak and points. Only an archived habit can be deleted, after a warning.
- **Habits added or archived mid-month**: the monthly figure counts only the days they were in use.
- **Same item edited on two devices**: the newest edit wins, per item. Mood, journal, water, sleep and steps are separate items.

## Out of scope

Etsy promotion, Claude plan advice, and the author's own artwork. All scenes here are original drawings.
