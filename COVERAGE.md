# Requirements coverage

27 December 2026. Every requirement in `REQUIREMENTS.md` is implemented. "Test" means an automated check passes against the built app in Chrome; "Seen" means checked by eye in screenshots.

| Ids | Requirement | Checked by |
|---|---|---|
| A1, A18 | One question at a time, no sample data | Test: setup |
| A2, B1 | Side menu, 10 pages | Test: layout on 5 screen sizes, phone menu |
| A3, B12 | Greeting, date, clock, word | Test: today |
| A4, A23 | To-dos, confetti only when all are done | Test: today |
| A5, A22, B14 | Habit cards, filter, streak, edit, reorder, archive, delete; tick bounce | Test: habits. Bounce: in the code, not separately tested |
| A6, A7 | 5 moods, journal | Test: mood, journal and water |
| A8, A9 | Goal cards, plus and minus, total | Test: goals |
| A10, A11 | Month view; add, change, remove plans | Test: calendar, phone |
| A12 | 365 dots in mood colours | Test: year |
| A13 | Edit and delete everything typed | Test: every page's workflow |
| A14 | Saved on return | Test: reloads throughout, leaving mid-typing, offline |
| A15 | Phone, one column, no overlap | Test: 340, 390, 820, 1100 and 1920 px |
| A16, A17, A19–A21 | Gradient, rounded frosted cards, fonts, fade | Seen. Gradient colours: test |
| A24, B15 | Water: 8 taps, Undo, empties at midnight | Test: mood, journal and water |
| A25, B4 | Savings jar, coins, changeable goal | Test: finances |
| A26 | Upload and drag photos; download the board | Test: vision board. Collage: unit tests for coverage, overlaps and edges. Downloads: unit tests for layout, line breaks and the PDF's structure; seen at phone and desktop sizes |
| B2 | Each tick climbs higher | Test: habits |
| B3 | Own face or drawn climber | Test: settings |
| B5 | Sounds | Switch tested; not listened to |
| B6 | Movement on every page | Seen: the scene sits behind every page |
| B7, B13 | 5 scenes, 4 times of day, picker | Test: scenes. All 20 versions seen |
| B8 | 7 themes plus your colours | Test: settings |
| B9 | Move, resize and hide blocks | Test: blocks. See the first limitation |
| B10 | Phone and laptop sync | Test: sync in two browsers, plus 10 protocol tests |
| B11 | Streak, points, level | Test: habits, stats |
| B16–B20 | Sleep dial, week chart, steps, workouts, meals, groceries | Test: health |
| C1–C4 | Finances, Content, Monthly reset, Settings | Test: one per page |

Also tested: to-dos for later days and repeating ones, habits a few times a week or on chosen weekdays, correcting past health days, goals that count by themselves, search, reminders (with a stand-in for system notifications), the backup suggestion, habits on a phone's first screen, compressed files, today's plans on Today, asking the browser to keep the data after setup and restore, new versions waiting for **Update**, accessibility rules (WCAG 2.1 A and AA, by axe) on every page in morning and night scenes, keyboard use, the summit and self-counting goals being celebrated, Undo after clearing sleep or steps, changing a plan from its day, backup and restore, damaged backups, sync conflicts, and that the server never receives readable text.

The checks for the last round (summit, self-counting goals, Undo for sleep and steps, plans from a day, month titles, the note before 1 January) are written but have not run in Chrome yet; those features were checked by hand. The same goes for the vision board downloads, stickers and words, **Make a collage** and the board-only start.

The same checks are set up to run on GitHub for every pull request (`.github/workflows/check.yml`).

## Limitations

1. The Calendar, Year in dots and Vision board pages are each one large block, so there is nothing to rearrange on them.
2. Tested only in Chrome on a Mac, with phone sizes simulated. Not tried on real phones, Safari or Firefox.
3. The Docker image has not been built, because Docker was not running here.
4. Sync has run only on this computer, not over the internet. It needs an https address.
5. If the same journal entry is edited on two devices before they sync, the newest version replaces the other.
6. Automated accessibility scans can't fully judge text over the illustrated scenes.
7. The planner covers 2027 only. The year is one constant in `src/config.ts`.
8. Reminders only come while the planner is open. Reminding a closed phone needs push messages from an online server.
9. Changing how often a habit is done also changes how past months are judged.
10. Vision board photos are stored at up to 1200 pixels, so one stretched across an A3 poster looks soft.
11. Text in the vision board PDF is part of the picture, so it can't be selected or searched.
12. Emoji stickers look the way each device draws emoji, so they differ between an iPhone and an Android phone. A device still on an older version shows stickers and words as blank cards until it updates.
13. Someone who starts with only a vision board reaches Settings, sync and backup after finishing setup.
14. `npm audit` lists 4 moderate advisories in the offline-support build tool. None are in the shipped app or server.
