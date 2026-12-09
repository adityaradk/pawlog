# PawLog – Heuristic Evaluation Feedback Log

Record every issue evaluators find, even small ones. Use one row per issue.

## Severity scale (Nielsen)

| Rating | Meaning |
|---|---|
| 0 | Not a usability problem |
| 1 | Cosmetic – fix only if time allows |
| 2 | Minor – low priority |
| 3 | Major – important to fix, high priority |
| 4 | Catastrophe – must fix before release |

## Heuristics (for the “Heuristic violated” column)

H1 Visibility of system status · H2 Match between system and the real world · H3 User control and freedom · H4 Consistency and standards · H5 Error prevention · H6 Recognition rather than recall · H7 Flexibility and efficiency of use · H8 Aesthetic and minimalist design · H9 Help users recognize, diagnose, and recover from errors · H10 Help and documentation

**Status values:** Open · Planned · Fixed (link commit) · Won’t fix (say why)

## Round 1 – Nov 17 in-class evaluation

We didn't take notes during the session. This is the comment we remember.

| # | Evaluating team | Screen/flow | Issue | Heuristic violated | Severity (0–4) | Suggested fix | Status |
|---|---|---|---|---|---|---|---|
| 1 | Peer team (not recorded) | Dashboard | Urgent items don't stand out; nothing says what to handle first | H1 | 3 | Make overdue items visually louder and summarize them at the top | Fixed (67b369f) |

## Round 2 – Dec 8 follow-up review (team, AI-assisted)

Done by our team against the three evaluation tasks, with an AI reviewer (Claude) looking at screenshots. Not from other teams.

| # | Evaluating team | Screen/flow | Issue | Heuristic violated | Severity (0–4) | Suggested fix | Status |
|---|---|---|---|---|---|---|---|
| 2 | Our team + AI reviewer | Add record → follow-up | "Recheck in 3 weeks" means counting days on a blank date field; miscounts slip through | H6, H5 | 3 | Interval buttons from the visit date and a live "in N days" preview | Fixed (67b369f) |
| 3 | Our team + AI reviewer | Dashboard → doses | Dismissed dose can't be marked given after Undo closes; logged doses hidden behind a collapsed list | H3, H1 | 3 | "Record as given" on dismissed doses; done list open by default | Fixed (67b369f) |

## Revisions made

| Issue # (round) | What we changed | Why | Commit |
|---|---|---|---|
| 1 (R1) | Red summary banner, tinted overdue cards, "Overdue · 4 days" badge, colored counts | Overdue care should be the first thing you see | 67b369f |
| 2 (R2) | +1/+2/+3 weeks and +1 month buttons, live date preview | Vets give intervals, not dates | 67b369f |
| 3 (R2) | "Record as given" on dismissed doses, "Done today" list open by default | Users need to see and fix what they just did | 67b369f |
