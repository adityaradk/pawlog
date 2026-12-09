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

## Heuristic evaluation

On Nov 17, other teams used our clickable prototype over Zoom and evaluated it against Nielsen's heuristics while we watched.

The feedback that stuck with us was that urgent things didn't stand out. An overdue vaccine looked about the same as something due next week, so nothing on the screen told you "deal with this first." That's a **visibility of system status (H1)** problem, and we'd rate it a 3 (major) on Nielsen's 0–4 scale. It hits the core promise of the app: if the dashboard can't tell you what needs attention, it isn't answering "what do I need to do next?"

## Revision

We changed the dashboard so urgency is the first thing you notice:

- A **red summary banner** at the top whenever something is overdue ("1 overdue · 2 due today"), with a Review button that jumps to the overdue section.
- **Overdue cards look different from everything else**: a tinted red background, a thicker red edge, and a solid red badge that says how late the item is ("Overdue · 4 days").
- **Colored section counts**, so you can see how many items are overdue or due today before reading anything.
- Overdue is still listed first, and every color still comes with an icon and a word, so the change doesn't depend on color alone.

Before and after: `docs/screenshots/before-revisions/desktop-02-dashboard.png` and `docs/screenshots/desktop-02-dashboard.png` (phone: `before-revisions/mobile-02-dashboard.png` and `mobile-02-dashboard.png`).

## Other improvements after the prototype

While building the real version we also smoothed out a few things in the main flows: "+1 / +2 / +3 weeks" buttons for the follow-up date (vets usually give an interval, not a date), a "Record as given" option if you dismissed a dose by mistake, a "Done today" list on the dashboard, and only one confirmation message on screen at a time.

## What we'd do next

Add email reminders (right now reminders show up when you open the app). Let owners edit a pet's profile. And do a proper test with two or three actual first-time pet owners, with notes this time.

*We used Claude Code (Anthropic) to help write the code, tests and this document. Details are in the README.*
