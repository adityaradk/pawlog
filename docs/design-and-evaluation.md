# PawLog: design decisions and heuristic evaluation

## Who it's for and what it fixes

PawLog is for people who just got their first cat or dog. One of us got a cat this fall, and the vet info ended up everywhere: a paper sheet from the clinic, a few texts, a reminder in someone's calendar that never went off. The hard part wasn't storing the information. It was knowing what to do next and whether we'd already done it.

So the app is built around two questions: what has happened, and what do I need to do next.

## Design decisions

**The dashboard is a to-do list, not a records page.** When you open the app you see Overdue, Today and Upcoming, in that order, with counts. Records still matter, but they're one click away on the timeline. We figured most visits to the app would be "did I give the ear drops yet?", not "show me last year's vaccines."

**A follow-up is created from the record it belongs to.** When you save a vet visit you can switch on "Create a follow-up reminder" right there. The reminder links back to the visit ("Created from: Vet visit, Nov 17") and the visit shows its follow-up. We did this because the vet usually tells you the next step during the visit, and that's when you have the context.

**"Given" and "Dismissed" are different on purpose.** Dismissing a medication reminder only hides it. It never counts as giving the dose, and the history says so in plain words ("Dismissed – not recorded as given"). Pressing "Mark as given" twice can't log two doses; the server stores one log per scheduled dose. Mixing these up with a real pet's medication could actually matter, so we were strict about it.

**PawLog never suggests medical dates or doses.** Owners type what the vet told them. The app only helps with the arithmetic (see the "+3 weeks" buttons below).

**Units are always written out.** Every weight shows kg or lb next to it, and the weight page has a kg/lb toggle that converts everything on the page at once. Entries keep the unit they were entered in. We also block obviously wrong values (a 46 kg cat is almost always a typo for 4.6).

**Color is never the only signal.** Every status badge has an icon and a word: "Overdue · 4 days", "Given at 8:12 AM", "Missed – not given". This matters for color-blind users and for anyone looking at the app in sunlight on a phone.

**Phone first, but not phone only.** On a phone there's a bottom nav bar with five big targets. On desktop that becomes a sidebar. Forms collapse to one column, and buttons are at least 42px tall.

**Mistakes are hard to make and easy to undo.** Deleting anything opens a confirmation that says exactly what will go, including a linked follow-up. Marking a task done or logging a dose shows a short message with an Undo button. Form errors show up next to the field and say how to fix it ("This date has already passed. Choose today or a later date.").

**Empty states point to the next step.** A new account doesn't get a blank screen. It gets "Add your first pet," and each empty list explains what goes there.

## Backend and accounts

The frontend talks to an Express REST API backed by MongoDB Atlas. Passwords are hashed with bcrypt. Sign-in sets an httpOnly session cookie, and the session itself lives in the database, so signing out really ends it. Every query is filtered by the signed-in owner. If you change an id in the URL to someone else's pet, you get the same "not found" as for an id that doesn't exist. We have automated tests for that, plus a test that tries to log the same dose several times at once.

## How we evaluated it

**Round 1 (Nov 17, in class).** Other teams used our clickable prototype over Zoom and gave feedback. Honestly, we didn't write much down during the session, which we regret. The comment that stuck with us was that urgent things didn't stand out: an overdue vaccine looked about the same as something due next week, so nothing told you "deal with this first."

**Round 2 (Dec 8, our own follow-up review).** Because our Round 1 notes were thin, we went back through the three evaluation tasks ourselves against Nielsen's heuristics, with help from an AI reviewer (Claude) that we gave screenshots of every screen at desktop and phone width. We checked each finding against the app before acting on it. The two below came from this round, not from other teams.

| # | Source | Issue | Heuristic | Severity |
|---|---|---|---|---|
| 1 | Peer feedback, Nov 17 | Overdue items didn't stand out. Nothing told you what to handle first. | H1 Visibility of system status | 3 |
| 2 | Our review, Dec 8 | The vet says "recheck in 3 weeks," but the form only has a blank date field, so you have to count days on a calendar, and a miscount slips through. | H6 Recognition rather than recall, H5 Error prevention | 3 |
| 3 | Our review, Dec 8 | After you dismiss a dose and the Undo message closes, there's no way to mark today's dose as given, and the dashboard hides what you just logged behind a collapsed button. | H3 User control and freedom, H1 | 3 |

Severity uses Nielsen's scale: 0 not a problem, 1 cosmetic, 2 minor, 3 major, 4 catastrophe.

## Revisions

**1. Urgent items now jump out.** The dashboard opens with a red banner when something is overdue ("1 overdue · 2 due today") and a Review button that scrolls to it. Overdue cards have a tinted background and a solid red badge that says how late they are ("Overdue · 4 days"), and the section counts are colored. Before/after: `docs/screenshots/before-revisions/desktop-02-dashboard.png` vs. `docs/screenshots/desktop-02-dashboard.png`.

**2. "+1 week / +2 weeks / +3 weeks / +1 month" buttons on the follow-up date.** They count from the visit date, not from today, because that's what "in 3 weeks" means to a vet. Under the field you see the result before saving: "Tue, Dec 29 · in 21 days (21 days after the visit)". It's still the vet's interval; we're only doing the math. Before/after: `before-revisions/mobile-03-record-form.png` vs. `mobile-03-record-form.png`.

**3. Dismissing is recoverable and what you did stays visible.** A dismissed dose now has a "Record as given" link on the dashboard and on the medication page. The "Done today and recently" list is open by default and shows each dose's status ("Given", "Dismissed – not recorded as given").

We also made a few smaller changes while we were in there: only one message shows at a time and it closes when you change pages, the three quick actions sit in one compact row on phones, and the dashboard button says "Add record" like the timeline does.

## What we'd do next

Add Undo to weight logging and warn when the same day is logged twice. Add email reminders (right now reminders show up when you open the app). Let owners edit a pet's profile. And do a proper test with two or three actual first-time pet owners, with notes this time.

*We used Claude Code (Anthropic) to help write the code, tests and this document, and as a reviewer in our Round 2 follow-up. Details are in the README.*
