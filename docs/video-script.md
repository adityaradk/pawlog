# Video script (target 2:45, hard limit 3:00)

Record on the live Render site at desktop width. Sign in with "Continue with demo account" right before recording so the dates are fresh. Read at a normal pace; it's fine to sound casual. Plain text = say it. *Italics* = what to do on screen.

---

**0:00 – The problem** *(sign-in page)*

One of us got a cat this fall. Within a month the vet stuff was all over the place: a paper sheet from the clinic, some texts, a calendar reminder that never went off. Knowing what had already happened was hard enough. Knowing what to do next was worse.

PawLog is a pet health tracker for first-time cat and dog owners. It answers two questions: what's happened, and what do I need to do next.

**0:20 – Accounts** *(click "Continue with demo account")*

You can make a real account; passwords are hashed and the session lives on the server. For the demo I'll use a sample account with two pets, Miso and Biscuit.

**0:30 – Dashboard and the first revision** *(dashboard)*

This is the dashboard. It's a to-do list, not a records page, because most of the time you're opening the app to check what's due. Things are grouped into Overdue, Today and Upcoming.

In our class evaluation, someone told us urgent stuff didn't stand out. An overdue vaccine looked about the same as something due next week. So we added this red banner at the top, and overdue cards now say how late they are. *(point at "Overdue · 4 days")*

**0:55 – Flow 1: vet visit to follow-up** *(click Add record)*

Say Miso just had an ear check. I'll add the visit… *(type "Ear check", a short note, weight 4.7 kg)* …and the vet wants a recheck in three weeks. I turn on a follow-up reminder… *(toggle, type "Recheck ears")* …and instead of counting days on a calendar, I tap "+3 weeks". We added that after our second review, since vets give you intervals, not dates. It shows me the actual date before I save.

*(Save)* The message tells me exactly what got created. *(click View task)* And the task links back to the visit it came from. *(click the "Created from" link)*

**1:35 – Flow 2: medication** *(back to the dashboard, Today section)*

Miso is on ear drops twice a day. I'll mark the morning dose as given. *(click)* It records the time, and I can undo it.

The evening dose isn't due yet, so I'll dismiss the reminder. *(click Dismiss)* Dismissing is not the same as giving a dose, and the app says so. *(point at the "Done today" list)* If I actually did give it later, I can still record it here. *(point at "Record as given")*

In the dose history you can tell given, dismissed and missed doses apart. *(open Medications → Dose history, scroll a little)*

**2:05 – Flow 3: weight** *(Weight in the nav)*

The weight page shows the latest weight, the previous one and the change, plus a trend chart. *(toggle to lb and back)* You can switch units and everything converts. If you type something impossible, like a 48 kg cat, it stops you. *(optional: show the error)*

**2:25 – Phone** *(resize the window narrow, or switch to a phone)*

It works on a phone too, with a bottom nav and one-column forms.

**2:35 – Wrap-up**

So that's PawLog: a React frontend, an Express and MongoDB backend, and a design shaped by the feedback we got. Thanks for watching.

---

**Checklist before recording:** browser zoom 100–110%, close other tabs, mic test, demo account freshly created (so Today has two doses), and keep it under 3:00.
